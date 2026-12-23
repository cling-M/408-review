#include<iostream>
#define MaxSize 10
typedef int ElemType;
typedef struct ThreadNode{
    ElemType data;
    struct ThreadNode *lchild,*rchild;
    int ltag,rtag; //左右线索标志
    // 当tag = 0的时候 表示指针指向的是孩子
    // 当tag =1 的时候 表示指针是线索
}ThreadNode,*ThreadTree;
// 设置一个全角变量pre 指向当前访问节点的前驱
ThreadNode * pre = NULL;

// 中序线索化二叉树T
void CreateInThread(ThreadTree T){
    pre = NULL;  //pre的初始值 设置成为NULL
    if(T!= NULL){  //检验是不是空二叉树
        InThread(T);  //中序线索化二叉树
        if(pre->rchild==NULL)   //注意！一定要对最后的节点进行处理
            pre->rtag = 1;
    } 
}
// 中序遍历二叉树 一边遍历一边线索化
void InThread(ThreadTree T){
    if(T!=NULL){
        InThread(T->lchild);  //中序遍历左子树
        visit(T);
        InThread(T->rchild);
    }   
}
// 线索化
void visit(ThreadNode *q){
    if(q->lchild==NULL){ //左子树为空 建立前驱线索
        q->lchild = pre;
        q->ltag = 1;
    }
    if(pre!=NULL&&pre->rchild==NULL){
        pre->rchild = q;
        pre->rtag =1;
    } 
    pre = q;
}
// 此方法 先序 中序 后序都是通用的（切换位置遍历的顺序即可）
/*如果是先序线索化（已经访问完了左子树 然后再访问根节点） 会出现死循环的情况 那么我们就需要对遍历代码进行修改
void InThread(ThreadTree T){
    if(T!=NULL){
        visit(T);
        if(pre->ltrag == 0) //lchild不是前驱线索
        InThread(T->lchild);  //中序遍历左子树
        InThread(T->rchild);
    }   
}
*/ 