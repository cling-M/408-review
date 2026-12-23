#include<iostream>
#define MaxSize 100
struct ElemType{
    int value;
};
//二叉树的顺序存储
struct TreeNode{
    ElemType value;  //节点中的元素数据
    bool isEmpty;  //节点是否为空
};

int main(){
    TreeNode t[MaxSize];
    /*
    定义一个长度是MaxSize的数组t，
    如果是完全二叉树：
        按照从上到下，从左到右的顺序依次存储完全二叉树中的各个节点
        这个符合之前说的 i的左孩子是2i等，文件在前面可以看
    
    如果不是完全二叉树：
        想要运用完全二叉树的性质 那么就需要按照完全二叉树的方式存储（不是说修改空缺 而是修改编号 严格按照完全二叉树的变化要进行编写）
        那么 如果想判断 它有没有左孩子或者还右孩子 那么就不能参考安全二叉树 只能用isEmpty这个函数来判断 它是不是存在
    那么 普通的二叉树 参考完全二叉树的方法进行编写 就会浪费很多空间 最坏情况就是 高度为h且只有h个节点的单只树（所有节点只有右孩子）也需要2ʰ-1个存储单元
    所以在实际的应用当中 就很少就用顺序存储的方式来存储二叉树    
        */

// ---------
    // 定义一个空树
    BiTree root = NULL;

    // 插入根节点
    root = (BiTree) malloc(sizeof(BiTNode));
    root->data = {1};
    root->lchild = NULL;
    root->rchild = NULL;


    // 插入新节点
    BiTNode * p = (BiTNode *)malloc(sizeof(BiTNode));
    p->data = {2};
    p->lchild = NULL;
    p->rchild = NULL;
    root->lchild = p;
}


// 二叉树的链式存储
typedef struct BiTNode{
    ElemType data;  //数据域
    struct BiTNode *lchild,*rchild;  //左右孩子指针
    // struct BiTNode *parent; //如果这个新的项目 需要很频繁的去找父节点 那么就可以设计一个全新的指针 指向父节点 这个也叫做三叉链表
    // 考研当中喜欢不带父节点的考法
}BiTNode,*BiTree;

// 二叉树的链式存储的初始化