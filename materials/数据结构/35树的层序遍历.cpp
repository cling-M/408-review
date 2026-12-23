/*
    核心思想：利用一个队列来辅助进行完成
    先给头节点入队 然后开始检验是否有左右孩子 如果有左右孩子 那么就直接进队然后出队
    如果没有孩子那么就直接出队
*/
#include<iostream>
#define MaxSize 10
typedef BiTNode ElemType;
// 层序遍历
void LevelOrder(BiTree N){
    LinkQueue Q;
    InitQueue(Q);
    BiTree p;
    EnQueue(Q,N);
    while(Empty(Q) != true){
        DeQueue(Q,p);
        visit(p);
        if(p->lchild != NULL)
            EnQueue(Q,p->lchild);
        if(p->rchild != NULL)
            EnQueue(Q,p->rchild);
    }
}

void visit(BiTNode N){
    printf("%s",N.data);
}

// 1 定义一个链队
typedef struct LinkNode {
    BiTNode data; //数据域
    struct LinkNode *next; //
}LinkNode;
typedef struct {
    LinkNode *front,*rear;
}LinkQueue;

// 引入 入队和出队函数 以及 判空 初始化
bool InitQueue(LinkQueue &Q){
    //初始时，头指针和尾指针都是指向头节点的
    Q.front = Q.rear = (LinkNode *)malloc(sizeof(LinkNode));
    if(Q.front == NULL) return false;
    Q.front->next = NULL;
    return true;
}

bool Empty(LinkQueue Q){
    if(Q.front == Q.rear) 
        return true;
    else
        return false;
}

bool EnQueue(LinkQueue &Q, ElemType e){
    LinkNode *s = (LinkNode*)malloc(sizeof(LinkNode));
    if(s == NULL)
        return false;
    s->data = e;
    s->next = NULL;
    Q.rear->next = s;
    Q.rear = s;
    return true;
}

bool DeQueue(LinkQueue &Q,ElemType &e){
    if(Q.front == Q.rear) return false;
    LinkNode *s = Q.front->next;
    e = s->data;
    Q.front->next = s->next;
    if(s == Q.rear){    //如果这个节点是这个队列的最后一个节点 需要特殊处理
        Q.front = Q.rear;
    }
    free(s);
    return true;
}

//定义一个 二叉树
typedef struct BiTNode{
    ElemType data;  //数据域
    struct BiTNode *lchild,*rchild;  //左右孩子指针
}BiTNode,*BiTree;

