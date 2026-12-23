#include "head.h"
/*
并查集：
    如何实现”集合的关系“
    ”并查集“的代码实现
    ”并查集“的优化
*/
//双亲表示法
typedef struct{
    ELemType data;
    int parent;
}PTNode;
typedef struct{
    PTNode nodes[MaxSize]; //用于双亲表示
    int n ;
}PTree;

/*
并查集就是用这个双亲表示法来进行存储
那么直线并和查的两个操作
    FIND 查操作 就一直向上找双亲 一直到双亲的下标等于-2
    Union 并操作 就给FIND 到的那个那个东西的下标成你想并的那个数组的下标 
*/

//并查集的初始化
//并查集在最初的时候 还没有进行分类的时候 所有的元素 都事属于自己的 所以下标都是-1 
//所以在进行初始化的时候可以用for循环直接边写
#define SIZE 13

int UFSet[SIZE];

void Initial(int S[])
{
    for(int i=0;i<SIZE;i++)
        S[i] = -1;
}

int FInd(int S[],int x){
    while (S[x] >= 0) { //循环找到x的根
        x = S[x]
    }
    return x; 
    //最坏时间复杂度是O(n)
}

void Union(int S[],int Root1,int Root2){
    //要求root1和root2是两个不同的集合
    if (Root1 == Root2) {
        return;
    }
    S[Root2] = Root1;
    //最坏时间复杂度是O(1)
}

//如果知道两个函数 想给他们所在的类进行归并 那么就可以先Find 再Union 


//对并查集进行优化：
//思路：
//  主要是Find函数 他的查找 是直接去找他的父节点 那么我们就可以 通过降低这个树的高度 来使时间复杂度降低 
//  所以可以让一个小树 合并到一个大树当中 那么虽然树的深度不变 所展示的东西会更多
//  
//  1 用根节点的绝对值表示树的节点总数 
//  2 Union操作 让小树合并到大树 
void fix_Union(int S[],int root1,int root2){
    if(root1 = root2) return;
    if(S[root2] > S[root1]) { //用负数来存储节点 数字更小的 它的节点数更加的多
        S[root1] += S[root2]; //累加节点总数
        S[root2] = root1; //小树合并到大树
    }else{
        S[root2] += S[root1];  //累加节点总数
        S[root1] = root2;   //小树合并成为大树
    }
}
//优化之后的数的高度 就 不会超过log2n + 1 
// 优化之后的 Find 的 时间复杂度 就不会超过log2n


