#include "./head.h" 
typedef struct ThreadNode{
    ElemType data;
    struct ThreadNode *lchild,*rchild;
    int ltag,rtag; //左右线索标志
    // 当tag = 0的时候 表示指针指向的是孩子
    // 当tag =1 的时候 表示指针是线索
}ThreadNode,*ThreadTree;
/*
    中序后继
    在已经完成线索化的前提下：
        如果这个节点的度为2 那么按照中序遍历 它的后继应该是“当前的节点的右孩子的「左孩子」的循环
*/

// 找到以P为根的子树中，第一个被中序遍历的节点
ThreadNode *Firstnode(ThreadNode *p){
    // 循环找到最左下的节点（不一定是叶子节点）
    while(p->ltag==0) p=p->lchild;
    return p;
}

// 那么联合起来的话 就是
ThreadNode *NextNode(ThreadNode *p){
    // 右子树中最左下的节点
    if(p->rtag == 0) return Firstnode(p->rchild);
    else return p->rchild;
}

void visit(ThreadNode *T){
    printf("%s",T->data);
}

// 接下来 利用这两个函数就可以不用递归方式调用 仅仅用一个for循环 就遍历这一整个树
void Inorder(ThreadNode *T){
    for(ThreadNode *p = Firstnode(T);p != NULL;p=NextNode(p)){
        visit(p);
    }
}
// 中序线索二叉树找中序前序
// 有了前面的基础就可以发现了 中序遍历的前序 也就是 当前的节点的 左孩子的「右孩子」的循环
ThreadNode *Lastnode(ThreadNode *p){
    // 循环找到最右下的节点（不宜当是叶子节点）
    while(p->rtag == 0) p=p->rchild;
    return p;
}
//在中序线索二叉树中找到节点p的前驱节点
ThreadNode *Prenode(ThreadNode *p){
    // 左子树中最右下的节点
    if(p->ltag == 0) return Lastnode(p->lchild);
    else return p->lchild;  //ltag =1 那么就直接返回前驱线索
}

//对中序线索二叉树进行逆向的中序遍历
void RevInorder(ThreadNode *T){
    for(ThreadNode *p = Lastnode(T);p!=NULL;p = Prenode(p)){
        visit(p);
    }
}

//对于先序后继 如果他有左孩子 那么 它的后继就是左孩子 
//如果他没有左孩子 那么它就肯定有右孩子 那么它的后继 就是右孩子
// 先序链表 它的第一个就是跟节点 那么它的左右孩子 只能是它的后继 所以 没有办法直接找到他的前驱节点 
// 对于先序前驱
// 想找到他的前驱那么它就需要在定义的时候 定义成三叉链表或者是 按照土办法重新遍历一遍
// 如果能找到p的父节点并且p是左孩子 那么p的父节点即为其前驱
// 如果能找到p的父节点 并且p是右孩子，它是左兄弟为空 那么p的父节点就是它的前驱节点
// 如果能找到p的父节点 并且p的右孩子，它左兄弟非空，那么p的前驱为左兄弟子树中最后一个被先序遍历的节点

// 对于后序前驱
// 如果他有左孩子 并且有右孩子 那么它的前驱节点就是它的右孩子
// 如果他有左孩子 但是没有右孩子 那么它的前驱节点就是它的左孩子
// 对于后序后继
// 它的根节点是最后一个 所以没有办法找到他的后继节点 或者是 按照土办法 从头开始进行遍历
// 按照三叉链表
// 如果能找到p的父节点 并且p是右孩子 那么p的父节点就是它的后继节点
// 如果能找到p的父节点 并且p是左孩子 它的右兄弟是空 那么它的父节点就是它的后继结点
// 如果能找到p的父节点 并且p是左孩子 它的右兄弟是非空 那么他的后继节点就是 它的右兄弟的访问的第一个节点
// 如果p是根节点 没有父节点 那么它也就没后继节点
