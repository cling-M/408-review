(() => {
  'use strict';

  const STORE_KEY = '408-review-settings-v1';
  const DEFAULTS = {
    batchSize: 10,
    nodeLimit: 0,
    numFrom: null,
    numTo: null,
    shuffle: false,
    done: {},
    theme: 'dark',
    subject: '__all__',
  };

  const state = {
    snapshot: null,
    explanations: {},
    settings: loadSettings(),
    query: '',
    batchIndex: 0,
    selectedNodeId: null,
    selectedOrphanId: null,
    selectedFileIndex: 0,
    renderMode: 'rendered',
    searchResults: [],
    scrollToMatch: false,
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
  const sep = (s) => String(s).replace(/[_\-\s]+/g, ' ').trim().toLowerCase();
  const compact = (s) => String(s).replace(/[_\-\s]+/g, '').toLowerCase();
  const truncate = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;

  function loadSettings() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') };
    } catch {
      return { ...DEFAULTS };
    }
  }
  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.settings)); } catch { /* ignore */ }
  }
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.add('hidden'), 2600);
  }
  function explainFor(path) {
    if (!path) return '';
    return state.explanations[path] || state.explanations[path.split('/').pop()] || '';
  }

  async function loadData(cacheBust) {
    const suffix = cacheBust ? '?t=' + Date.now() : '';
    const [snapRes, expRes] = await Promise.all([
      fetch('data/snapshot.json' + suffix, { cache: 'no-store' }),
      fetch('data/explanations.json' + suffix, { cache: 'no-store' }),
    ]);
    if (!snapRes.ok) throw new Error('快照加载失败: ' + snapRes.status);
    state.snapshot = await snapRes.json();
    state.explanations = expRes.ok ? await expRes.json() : {};
    document.documentElement.dataset.theme = state.settings.theme;
    $('source-label').textContent = state.snapshot.sourceDir;
    syncSettingsUI();
    renderAll();
  }

  function filteredNodes() {
    const { subject, numFrom, numTo, nodeLimit, shuffle } = state.settings;
    let list = state.snapshot.nodes.slice();
    if (subject !== '__all__') list = list.filter((n) => n.subject === subject);
    if (numFrom !== null && numFrom !== '') list = list.filter((n) => n.number >= Number(numFrom));
    if (numTo !== null && numTo !== '') list = list.filter((n) => n.number <= Number(numTo));
    if (shuffle) {
      const salt = compact(subject) + ':' + numFrom + ':' + numTo;
      list.sort((a, b) => hash(a.id + salt) - hash(b.id + salt));
    }
    if (nodeLimit > 0) list = list.slice(0, nodeLimit);
    return list;
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function chunks(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  }

  function searchNodes(query) {
    const q = query.trim();
    if (!q) return [];
    const qCompact = compact(q);
    const qSep = sep(q);
    const words = qSep.split(' ').filter(Boolean);
    const results = [];
    for (const node of state.snapshot.nodes) {
      const titleCompact = compact(node.title);
      const codeTitleCompact = compact(node.code + node.title);
      const explain = node.files.map((f) => explainFor(f.path)).join(' ');
      let score = 0;
      let matchedFile = null;
      let snippet = '';

      if (titleCompact === qCompact || compact(node.code) === qCompact) score = 100;
      else if (titleCompact.includes(qCompact) || codeTitleCompact.includes(qCompact)) score = 80;
      else if (String(node.number) === q.trim()) score = 90;
      else if (words.every((w) => sep(node.title).includes(w))) score = 70;
      else if (words.every((w) => explain.toLowerCase().includes(w))) {
        score = 50;
        snippet = makeSnippet(explain, words);
      }

      if (score === 0) {
        for (const f of node.files) {
          const text = f.content.toLowerCase();
          if (words.every((w) => text.includes(w))) {
            score = 30;
            matchedFile = f;
            snippet = makeSnippet(f.content, words);
            break;
          }
        }
      }
      if (score === 0) {
        const compactContent = compact(node.files.map((f) => f.name + ' ' + f.content).join(' '));
        if (qCompact.length >= 2 && compactContent.includes(qCompact)) {
          score = 20;
          matchedFile = node.files[0];
          snippet = makeSnippet(matchedFile.content, [qCompact]);
        }
      }
      if (score > 0) results.push({ node, score, matchedFile, snippet });
    }
    for (const orphan of state.snapshot.orphans || []) {
      const titleCompact = compact(orphan.name);
      const explain = explainFor(orphan.path);
      let score = 0;
      let snippet = '';
      if (titleCompact === qCompact || titleCompact.includes(qCompact)) score = 60;
      else if (words.length && words.every((w) => orphan.name.toLowerCase().includes(w))) score = 55;
      else if (words.length && words.every((w) => explain.toLowerCase().includes(w))) {
        score = 45;
        snippet = makeSnippet(explain, words);
      } else if (words.length && words.every((w) => orphan.content.toLowerCase().includes(w))) {
        score = 15;
        snippet = makeSnippet(orphan.content, words);
      }
      if (score > 0) results.push({ orphan, score, snippet });
    }
    results.sort((a, b) => b.score - a.score || (a.node ? a.node.number : 9999) - (b.node ? b.node.number : 9999));
    return results;
  }
  function makeSnippet(text, words) {
    const lower = text.toLowerCase();
    let pos = -1;
    for (const w of words) {
      const i = lower.indexOf(w);
      if (i >= 0 && (pos < 0 || i < pos)) pos = i;
    }
    if (pos < 0) return '';
    const start = Math.max(0, pos - 30);
    const end = Math.min(text.length, pos + 80);
    return (start > 0 ? '…' : '') + text.slice(start, end).replace(/\s+/g, ' ') + (end < text.length ? '…' : '');
  }
  function highlight(text, words) {
    if (!words.length) return esc(text);
    const pattern = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return esc(text).replace(new RegExp('(' + pattern + ')', 'gi'), '<mark>$1</mark>');
  }
  function searchWords() {
    return sep(state.query).split(' ').filter((w) => w.length >= 2);
  }

  function renderTopStats() {
    const s = state.snapshot.stats;
    const doneCount = Object.keys(state.settings.done).filter((id) => state.settings.done[id]).length;
    $('top-stats').innerHTML =
      `<span>节点 <b>${s.nodes}</b></span><span>文件 <b>${s.files}</b></span><span>已复习 <b>${doneCount}</b></span>`;
  }

  function renderSubjects() {
    const counts = {};
    for (const n of state.snapshot.nodes) counts[n.subject] = (counts[n.subject] || 0) + 1;
    const list = [{ name: '__all__', label: '全部', count: state.snapshot.nodes.length }]
      .concat(state.snapshot.subjects.map((name) => ({ name, label: name, count: counts[name] || 0 })))
      .filter((item) => item.count > 0 || item.name === '__all__');
    $('subjects').innerHTML = list.map((item) =>
      `<button class="chip ${state.settings.subject === item.name ? 'active' : ''}" data-subject="${esc(item.name)}">${esc(item.label)} ${item.count}</button>`
    ).join('');
    $('subjects').querySelectorAll('.chip').forEach((btn) => {
      btn.onclick = () => {
        state.settings.subject = btn.dataset.subject;
        saveSettings();
        state.batchIndex = 0;
        renderAll();
      };
    });
  }

  function renderResults() {
    const list = $('result-list');
    const words = searchWords();
    if (state.query.trim()) {
      $('list-label').textContent = `搜索结果 (${state.searchResults.length})`;
      if (!state.searchResults.length) {
        list.innerHTML = '<div class="empty-list">没有匹配内容</div>';
        return;
      }
      list.innerHTML = state.searchResults.map((r) => {
        const snip = r.snippet ? `<div class="result-snippet">${highlight(r.snippet, words)}</div>` : '';
        if (r.orphan) {
          const o = r.orphan;
          return `<button class="result-item ${state.selectedOrphanId === o.id ? 'active' : ''}" data-orphan="${esc(o.id)}">
            <div class="result-top"><span class="result-num">附</span><span class="result-title">${highlight(o.name, words)}</span>${state.settings.done[o.id] ? '<span class="done-dot">✓</span>' : ''}</div>
            <div class="result-sub">${esc(o.subject)} · 未编号资料</div>${snip}</button>`;
        }
        const n = r.node;
        const sub = (r.matchedFile ? r.matchedFile.name : `${n.subject} · ${n.files.length} 份资料`);
        return `<button class="result-item ${state.selectedNodeId === n.id && !state.selectedOrphanId ? 'active' : ''}" data-node="${esc(n.id)}" data-file="${r.matchedFile ? esc(r.matchedFile.path) : ''}">
          <div class="result-top"><span class="result-num">${esc(n.code)}</span><span class="result-title">${highlight(n.title, words)}</span>${state.settings.done[n.id] ? '<span class="done-dot">✓</span>' : ''}</div>
          <div class="result-sub">${esc(sub)}</div>${snip}</button>`;
      }).join('');
      list.querySelectorAll('.result-item').forEach((btn) => {
        btn.onclick = () => {
          if (btn.dataset.orphan) selectOrphan(btn.dataset.orphan);
          else selectNode(btn.dataset.node, btn.dataset.file);
        };
      });
      return;
    }
    const nodes = filteredNodes();
    const size = Math.max(1, Number(state.settings.batchSize) || 10);
    const batches = chunks(nodes, size);
    if (batches.length === 0) state.batchIndex = 0;
    else state.batchIndex = Math.min(state.batchIndex, batches.length - 1);
    const current = batches[state.batchIndex] || [];
    $('list-label').textContent = `节点列表 (${current.length} / ${nodes.length})`;
    if (!nodes.length) {
      list.innerHTML = '<div class="empty-list">当前筛选条件下没有节点</div>';
      return;
    }
    list.innerHTML = current.map((n) => {
      const file = n.files[0];
      const explain = explainFor(file ? file.path : '');
      return `<button class="result-item ${state.selectedNodeId === n.id && !state.selectedOrphanId ? 'active' : ''}" data-node="${esc(n.id)}">
        <div class="result-top"><span class="result-num">${esc(n.code)}</span><span class="result-title">${esc(n.title)}</span>${state.settings.done[n.id] ? '<span class="done-dot">✓</span>' : ''}</div>
        <div class="result-sub">${esc(file ? file.name : n.subject)}</div>
        ${explain ? `<div class="result-snippet">${esc(truncate(explain, 56))}</div>` : ''}
      </button>`;
    }).join('');
    list.querySelectorAll('.result-item').forEach((btn) => {
      btn.onclick = () => selectNode(btn.dataset.node);
    });
  }

  function renderBatchBar() {
    const nodes = filteredNodes();
    const size = Math.max(1, Number(state.settings.batchSize) || 10);
    const batches = chunks(nodes, size);
    $('batch-indicator').textContent = `${batches.length ? state.batchIndex + 1 : 0} / ${batches.length}`;
    $('btn-prev').disabled = state.batchIndex <= 0;
    $('btn-next').disabled = state.batchIndex >= batches.length - 1;
    const doneInView = nodes.filter((n) => state.settings.done[n.id]).length;
    $('progress-fill').style.width = nodes.length ? (doneInView / nodes.length * 100) + '%' : '0%';
    $('progress-text').textContent = `当前范围已复习 ${doneInView} / ${nodes.length}`;
  }

  function findNode(id) {
    return state.snapshot.nodes.find((n) => n.id === id) || null;
  }
  function selectNode(id, filePath) {
    const node = findNode(id);
    if (!node) return;
    state.selectedNodeId = id;
    state.selectedOrphanId = null;
    state.scrollToMatch = !!filePath;
    const nodes = filteredNodes();
    const size = Math.max(1, Number(state.settings.batchSize) || 10);
    const idx = nodes.findIndex((n) => n.id === id);
    if (idx >= 0) state.batchIndex = Math.floor(idx / size);
    state.selectedFileIndex = filePath
      ? Math.max(0, node.files.findIndex((f) => f.path === filePath))
      : 0;
    renderAll();
  }
  function selectOrphan(id) {
    const orphan = (state.snapshot.orphans || []).find((o) => o.id === id);
    if (!orphan) return;
    state.selectedOrphanId = id;
    state.selectedNodeId = null;
    state.selectedFileIndex = 0;
    state.scrollToMatch = true;
    renderAll();
  }
  function currentFile() {
    if (state.selectedOrphanId) {
      return (state.snapshot.orphans || []).find((o) => o.id === state.selectedOrphanId) || null;
    }
    const node = findNode(state.selectedNodeId);
    if (!node || !node.files.length) return null;
    return node.files[Math.min(state.selectedFileIndex, node.files.length - 1)] || null;
  }

  function renderMarkdown(src, words) {
    const lines = src.split(/\r?\n/);
    const html = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;
    const inline = (s) => esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    const flushList = () => { if (inList) { html.push('</ul>'); inList = false; } };
    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        flushList();
        if (inCode) { html.push('<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>'); codeBuf = []; }
        inCode = !inCode;
        continue;
      }
      if (inCode) { codeBuf.push(line); continue; }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { flushList(); html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
      const li = line.match(/^\s*[-*+]\s+(.*)$/);
      if (li) { if (!inList) { html.push('<ul>'); inList = true; } html.push(`<li>${inline(li[1])}</li>`); continue; }
      flushList();
      if (!line.trim()) continue;
      html.push(`<p>${inline(line)}</p>`);
    }
    flushList();
    if (inCode) html.push('<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>');
    const out = html.join('\n');
    return words.length ? highlightHtmlText(out, words) : out;
  }
  function highlightHtmlText(html, words) {
    const pattern = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const re = new RegExp('(' + pattern + ')', 'gi');
    return html.split(/(<[^>]+>)/g).map((part) => part.startsWith('<') ? part : part.replace(re, '<mark>$1</mark>')).join('');
  }
  const KW = /\b(auto|bool|break|case|char|class|const|continue|default|delete|do|double|else|enum|extern|float|for|goto|if|inline|int|long|namespace|new|nullptr|private|protected|public|return|short|signed|sizeof|static|struct|switch|template|this|throw|try|typedef|typename|union|unsigned|using|virtual|void|while|true|false|NULL|printf|scanf|cin|cout|endl|include|define|import|from|def|func|package|var|let|function)\b/g;
  function highlightCode(line) {
    let out = esc(line);
    out = out.replace(/(&quot;(?:\\.|[^&])*?&quot;|&#39;(?:\\.|[^&])*?&#39;)/g, '<span class="tok-str">$1</span>');
    out = out.replace(KW, '<span class="tok-kw">$1</span>');
    out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    out = out.replace(/(\/\/.*$|\/\*[\s\S]*?\*\/)/g, '<span class="tok-com">$1</span>');
    return out;
  }

  function renderReader() {
    const node = findNode(state.selectedNodeId);
    const file = currentFile();
    $('btn-done').disabled = !node;
    $('btn-mode').disabled = !file;
    $('btn-copy').disabled = !file;
    $('btn-download').disabled = !file;
    $('btn-done').textContent = node && state.settings.done[node.id] ? '✓ 已复习' : '标记已复习';
    $('reader-code').textContent = node ? node.code : (file ? '附' : '');

    if (!file) {
      $('reader-title').textContent = '代码与说明';
      $('reader-meta').textContent = '从左侧选择节点，查看对应说明与完整代码';
      $('explain-box').classList.add('hidden');
      $('file-tabs').innerHTML = '';
      $('reader-body').innerHTML = '<div class="empty-state">选择一个节点，立即查看说明与对应资料。</div>';
      return;
    }
    $('reader-title').textContent = node ? `${node.code} ${node.title}` : file.name;
    $('reader-meta').textContent = `${node ? node.subject : file.subject} · ${file.name} · ${(file.size / 1024).toFixed(1)} KB`;

    const explain = explainFor(file.path);
    if (explain) {
      $('explain-box').classList.remove('hidden');
      $('explain-file').textContent = file.name;
      $('explain-text').textContent = explain;
    } else {
      $('explain-box').classList.add('hidden');
    }

    const tabs = node ? node.files : [file];
    $('file-tabs').innerHTML = tabs.length > 1 || node
      ? tabs.map((f, i) =>
          `<button class="file-tab ${node && i === state.selectedFileIndex ? 'active' : ''}" data-index="${i}">${esc(f.name)}</button>`
        ).join('')
      : `<span class="file-tab active">${esc(file.name)}</span>`;
    $('file-tabs').querySelectorAll('.file-tab').forEach((btn) => {
      btn.onclick = () => { state.selectedFileIndex = Number(btn.dataset.index); renderReader(); };
    });

    const words = searchWords();
    const content = file.content.replace(/^\uFEFF/, '');
    const isMd = file.ext === '.md' || file.ext === '.markdown';
    if (state.renderMode === 'plain') {
      $('reader-body').innerHTML = `<div class="content-plain">${highlight(content, words)}</div>`;
    } else if (isMd) {
      $('reader-body').innerHTML = `<div class="md">${renderMarkdown(content, words)}</div>`;
    } else {
      const lines = content.split(/\r?\n/);
      $('reader-body').innerHTML = '<div class="content-code">' + lines.map((line, i) =>
        `<div class="code-line"><span class="line-no">${i + 1}</span><span class="line-text">${words.length ? highlightHtmlText(highlightCode(line), words) : highlightCode(line)}</span></div>`
      ).join('') + '</div>';
    }
    if (state.scrollToMatch) {
      state.scrollToMatch = false;
      requestAnimationFrame(() => {
        const hit = $('reader-body').querySelector('mark');
        if (hit) hit.scrollIntoView({ block: 'center' });
      });
    }
  }

  function syncSettingsUI() {
    const s = state.settings;
    $('batch-size').value = s.batchSize;
    $('batch-size-val').textContent = s.batchSize;
    $('node-limit').value = s.nodeLimit || 0;
    $('limit-val').textContent = s.nodeLimit > 0 ? `前 ${s.nodeLimit} 个` : '0 = 全部';
    $('num-from').value = s.numFrom ?? '';
    $('num-to').value = s.numTo ?? '';
    $('shuffle').checked = !!s.shuffle;
    $('settings-info').textContent = state.snapshot
      ? `资料目录：${state.snapshot.sourceDir}\n扫描时间：${state.snapshot.generatedAt}\n节点 ${state.snapshot.stats.nodes} 个（由前导编号动态生成），资料 ${state.snapshot.stats.files} 份，逐份说明 ${Object.keys(state.explanations).length} 份。\n文件名中「下划线 / 空格 / 连字符 / 无分隔」按等价处理，例如 01_静态数组.cpp 与 01静态数组.cpp 归入同一节点。`
      : '';
  }

  function renderAll() {
    if (!state.snapshot) return;
    state.searchResults = searchNodes(state.query);
    renderTopStats();
    renderSubjects();
    renderBatchBar();
    renderResults();
    renderReader();
  }

  function bindEvents() {
    $('search').addEventListener('input', (e) => {
      state.query = e.target.value;
      renderAll();
    });
    $('btn-prev').onclick = () => { state.batchIndex--; renderBatchBar(); renderResults(); };
    $('btn-next').onclick = () => { state.batchIndex++; renderBatchBar(); renderResults(); };
    $('btn-settings').onclick = () => { syncSettingsUI(); $('settings-mask').classList.remove('hidden'); };
    $('btn-close-settings').onclick = () => $('settings-mask').classList.add('hidden');
    $('settings-mask').onclick = (e) => { if (e.target === $('settings-mask')) $('settings-mask').classList.add('hidden'); };
    $('btn-theme').onclick = () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = state.settings.theme;
      saveSettings();
    };
    $('btn-rescan').onclick = async () => {
      const btn = $('btn-rescan');
      btn.disabled = true;
      btn.textContent = '扫描中...';
      try {
        const res = await fetch('/api/rescan', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || '重新扫描失败');
        await loadData(true);
        toast(`已重新扫描：${data.stats.nodes} 个节点，${data.stats.files} 份资料`);
      } catch (err) {
        toast('静态模式不支持重新扫描（' + err.message + '）');
      } finally {
        btn.disabled = false;
        btn.textContent = '重新扫描资料';
      }
    };
    $('btn-done').onclick = () => {
      const id = state.selectedNodeId || state.selectedOrphanId;
      if (!id) return;
      state.settings.done[id] = !state.settings.done[id];
      saveSettings();
      renderAll();
    };
    $('btn-mode').onclick = () => {
      state.renderMode = state.renderMode === 'rendered' ? 'plain' : 'rendered';
      $('btn-mode').textContent = state.renderMode === 'rendered' ? '渲染' : '原文';
      renderReader();
    };
    $('btn-copy').onclick = async () => {
      const file = currentFile();
      if (!file) return;
      try {
        await navigator.clipboard.writeText(file.content);
        toast('已复制文件内容');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = file.content;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('已复制文件内容');
      }
    };
    $('btn-download').onclick = () => {
      const file = currentFile();
      if (!file) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([file.content], { type: 'text/plain;charset=utf-8' }));
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
    };

    const bindNumber = (id, key) => {
      $(id).addEventListener('input', (e) => {
        state.settings[key] = e.target.value === '' ? null : Number(e.target.value);
        saveSettings();
        state.batchIndex = 0;
        renderAll();
      });
    };
    $('batch-size').addEventListener('input', (e) => {
      state.settings.batchSize = Number(e.target.value);
      $('batch-size-val').textContent = state.settings.batchSize;
      saveSettings();
      state.batchIndex = 0;
      renderAll();
    });
    $('node-limit').addEventListener('input', (e) => {
      state.settings.nodeLimit = Math.max(0, Number(e.target.value) || 0);
      $('limit-val').textContent = state.settings.nodeLimit > 0 ? `前 ${state.settings.nodeLimit} 个` : '0 = 全部';
      saveSettings();
      state.batchIndex = 0;
      renderAll();
    });
    bindNumber('num-from', 'numFrom');
    bindNumber('num-to', 'numTo');
    $('shuffle').addEventListener('change', (e) => {
      state.settings.shuffle = e.target.checked;
      saveSettings();
      state.batchIndex = 0;
      renderAll();
    });
    $('btn-reset-progress').onclick = () => {
      state.settings.done = {};
      saveSettings();
      renderAll();
      toast('已重置复习进度');
    };
  }

  bindEvents();
  loadData().catch((err) => {
    $('result-list').innerHTML = '<div class="empty-list">加载失败：' + esc(err.message) + '</div>';
    toast(err.message);
  });
})();
