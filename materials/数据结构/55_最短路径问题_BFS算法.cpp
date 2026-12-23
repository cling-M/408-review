#include "./head.h"
/*
最短路径问题：
    单源最短路径
        BFS算法(无权图)
        Dijkstra算法(带权图，无权图)
    各顶点间的最短路径
        Floyd算法(带权图，无权图)
*/
//广度有限算法的单源最短路径
void BFS_MIN_Distance(Graph G,int u){
    //d[i]表示从u到i的最短路径
    for(i=0;i<G.vexnum;++i){
        d[i] = INF;  //初始化路径长度
        path[i] = -1;  //最短路径从哪个顶点过来
    }
    d[u] = 0;
    visited[u] = true;
    Enqueue(Q,u);
    while (!isEmpty(Q)) { //BFS算法主过程
        Dequeue(Q,u);     //队头元素u出队
        for(w=FirstNeighbor(G,u);w>=0;w=NextNeighbor(G,u,w))
            if (!visited[w]) {    //w为u的尚未访问的邻接顶点
                d[w] = d[u] +1;    //路径的长度加1
                path[w] = u;       //最短路径应该是从u到w
                visited[w] = ture;  //设为已访问标记
                Enqueue(Q,w);       //顶点w入队
            }
    }
}
