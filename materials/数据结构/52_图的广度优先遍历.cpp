#include "./head.h"
/*
图的广度优先遍历：
    1，找到一个顶点相邻进的所有的节点
    2，标记哪些顶点被访问过
    3，需要一个辅助队列
有下面这两个图的基本操作就可以实现
    FirstNeighbor(G,x) 求图中顶点x的第一个邻接点，若有则返回顶点号，若x没有邻接点或图中不存在x，则返回-1
    NextNeighbor(G,x,y) 假设图G中顶点y是顶点x的一个邻接点 返回除x以外顶点x的下一个邻接点的顶点号，若y是x的最后一个邻接点，则返回-1
*/
#define MAX_VERTEX_NUM 100
typedef struct Graph;
bool visited[MAX_VERTEX_NUM]; //访问标记数组
                              //在全局变量当中的声明 bool类型默认就是false
void BFS(Graph G,int v)  //从顶点v出发 广度优先遍历图G 
{
    visit(v); //访问初始节点v
    visited[V] = true; //对v做已访问标记 
    Enqueue(Q,v);
    while (!isEmpty(Q)) {
        Dequeue(Q,v)  //顶点v出列 
        for (w=FirstNeighbor(G,v),w>=0;w=NextNeighbor(G,v,w)) {
            //检测v所有邻接点
            if (!visited[w]) { //w为v尚未访问的邻接顶点 
                visit(w); //访问顶点w 
                visited[w] = true;
                Enqueue(Q,w); //顶点w入队列 
                
            }//if 
        }//for 
    }//while 
}
//上面的算法存在问题 就是当图是不连通的时候 不能实现图的完全访问 所以是失败的
//所以修改方法也很简单 就是 增加一次 BFS之后 的检查 看看序列是不是都是true 如果不是 那么就继续执行BFS 
void BFSTraverse(Graph G){
    for(i=0;i<G.vexnux;++i)
        visited[i] = FALSE;  //访问标记数组初始化 
    InitQueue(Q); //初始化辅助队列Q;
    for(i=0;i<G.vexnux;++i) //这里是从0开始存储的 如果是从1开始存储 那么就改成1
        if (!visited[i] {
            BFS(G,i);
        }
}
/*
邻接矩阵存储的图
    访问V个顶点需要O(V)的时间 
    查找每个顶点的邻接点都需要O(V)的时间 而总共有V个顶点
    所以时间复杂度 = O(V + V的平方) = O(V的平方)

邻接表存储的图：
访问V个节点需要O(V)的时间 
查找每个节点共需要O(E)的时间 如果是无向图 那么就可以表示成 O(2E)
所以时间复杂度是O(V+E)
*/









