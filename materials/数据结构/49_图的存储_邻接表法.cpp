#include "./head.h"
/*
图的邻接表法 和树的孩子表示法差不多 
孩子表示法 ： 顺序存储各个节点，每个节点中保存孩子链表头指针

在无向图当中 边节点的数量是边的两倍 整体的空间复杂度是**节点的数量加上两个边的数量**
在有向图当中 边界点的数量就是边的数量 每个边指向一个节点 它的时间复杂度是 节点的数量加上边的数量
*/
#define MaxVertexNum 100
//边/弧
typedef struct ArcNode{
    int adjvex;  //边/弧指向的是哪一个节点
    struct ArcNode *next;  //指向下一条弧的指针 
    //InFoType info;   //边权值
}ArcNode;

//顶点
typedef struct VNode {
    ElemType data; //顶点信息
    ArcNode *first;  //第一条边/弧 
}VNode,AdjList[MaxVertexNum];

//用邻接表存储的图 
typedef struct  {
    AdjList vertuces;
    int vexnum,arcnum;//存储节点的数量和边的数量 
}ALGraph;
//值得注意的：邻接矩阵：只要去客人了顶点的编号 图的邻接矩阵表示方式是唯一的
//但是 邻接表的表示方式是不唯一的 
//邻接表 找有向图的入边 必须遍历整个邻接表 
//邻接表 无向图中删除边或顶点都不方便 
//适用于稀疏图和其他
