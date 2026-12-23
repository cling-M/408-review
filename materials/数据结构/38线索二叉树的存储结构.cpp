#include<iostream>
#define MaxSize 10
typedef int ElemType;

typedef struct ThreadNode{
    ElemType data;
    struct ThreadNode *lchild,*rchild;
    int ltag,ratg; //左右线索标志
    // 当tag = 0的时候 表示指针指向的是孩子
    // 当tag =1 的时候 表示指针是线索
}ThreadNode,*ThreadTree;
