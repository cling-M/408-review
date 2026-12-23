// 二叉树的遍历分为 先序遍历（中左右） 中序遍历（左中右） 和后续遍历（左右中）
// 遍历：按照某种顺序 给所有的节点全部访问一遍
#include<iostream>
typedef int ElemType;

typedef struct BiTNode{
    ElemType data;  //数据域
    struct BiTNode *lchild,*rchild;  //左右孩子指针
}BiTNode,*BiTree;

bool visit(BiTree N){
    printf("%d",N->data);
}

//前序遍历
bool PreOrder(BiTree N){
    if(N != NULL){
        visit(N);
        PreOrder(N->lchild);
        PreOrder(N->rchild);
    }
}
// 中序遍历
bool InOrder(BiTree N){
    if(N != NULL){
        PreOrder(N->lchild);
        visit(N);
        PreOrder(N->rchild);
    }
}
// 后续遍历
bool EndOrder(BiTree N){
    if(N != NULL){
        PreOrder(N->lchild);
        PreOrder(N->rchild);
        visit(N);
    }
}

// 求这个树的深度
int treedepth(BiTree N){
    if(N==NULL){
        return 0;
    }else{
        int l = treedepth(N->lchild);
        int r = treedepth(N->rchild);
        //树的深度Max（左子树和右子树）+1
        return l>r ? l+1 : r+1;
    }
}
int main(){
    BiTree N;
}