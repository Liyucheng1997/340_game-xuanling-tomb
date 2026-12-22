# 数字雕刻工具链

游戏里的有机形体和器物全部用代码雕刻：SDF 有向距离场定义形体 → 稀疏 Surface Nets 高模（数十万～数百万三角）→ meshoptimizer 减面 → 逐顶点烘焙法线 / AO / 凹凸 / 颜色 / 骨骼权重 → `public/models/*.bin`（meshopt 压缩）。运行时由 `src/gfx/sculpt.js` 解码，三平面微表面法线补足近看细节。

```sh
node tools/sculpt/bake.mjs skull            # 烘焙一个模型
node tools/sculpt/bake.mjs skull --draft    # 半精度快速预览
node tools/sculpt/bake.mjs all              # 全部
# 预览（需要 npm run dev 在 5174 端口运行）；v = 偏航,俯仰,缩放;…  yaw 0 = 正面
node tools/shot.mjs "viewer.html?m=skull&v=0,5,1;45,10,1;90,5,1;180,5,1&ds=14" out.jpg --size 1700x480
```

预览参数：`m` 模型名（逗号分隔可并排）、`v` 视角、`cols` 列数、`t=x,y,z` 看向的点、`light=lamp`（只有头灯，接近游戏）、`ds` 微表面密度（每米重复次数，人体≈6，石像≈3，小物件≈14）、`dk` 微表面强度、`wet` 0–1 湿润、`ev` 曝光、`pose=骨骼,rx,ry,rz;…` 摆姿势。

## 写一个模型

`models/<name>.mjs` 默认导出函数（文件名以 `_` 开头的是共享部件，不会单独烘焙；`export const variants = ['a','b']` 可一文件多变体，输出 `<name>-a.bin`）：

```js
import { Sculpt, ellipsoid, tube, mat, fbm } from '../sdf.mjs';
export default (variant) => {
  const S = new Sculpt();
  S.add(ellipsoid(0, 0.5, 0, 0.3, 0.4, 0.3), { mat: mat(0x8a8d80, 0.85, 0, 2) });
  S.sub(ellipsoid(0.1, 0.6, -0.28, 0.05, 0.04, 0.06), { k: 0.02, sym: 1 });
  S.displace = (x, y, z) => fbm(x * 20, y * 20, z * 20, 4) * 0.004;      // 表面起伏（只在表面附近求值）
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { /* 改 st.c (sRGB 0..1), st.r 粗糙度, st.m 金属度, st.e 自发光 */ };
  return { sculpt: S, min: [-0.5, -0.05, -0.5], max: [0.5, 1, 0.5], voxel: 0.004, tris: 40000, aoRadius: 0.2, cavity: 0.01 };
};
```

- 单位米，y 向上，**正面朝 -z**，落地物体底面在 y=0，中心在 x=z=0。包围盒要给足余量，否则会被切开。
- `add / sub / and`：平滑并、减、交。`k` 平滑半径，`sym:1` 关于 x=0 镜像，`b:[cx,cy,cz,r]` 包围球剔除（**零件多时必须写**，`tube` 自带；xf 包装后会丢，需手写）。顺序有意义：先加后减，被减掉的区域可以再加回来。
- 子 `Sculpt` 可以当零件 `add` 进来（保留各自材质）。
- `mat(hex, 粗糙度, 金属度, 细节层, 自发光)`；细节层：0 皮肤皱褶、1 织物、2 石/土颗粒、3 金属锈蚀。
- `st` 之外还能用 `cav`（>0 凸棱、<0 凹缝）做包浆和积灰，用 `ao` 做污垢。
- 图案浮雕：用 2D 距离函数（`polygon`、自己写的回纹/云纹）算出 0–1 的图案值，乘以深度加进零件的距离里，或放进 `S.displace`。注意 displace 只允许小位移（< 0.08 m），梯度不要太陡（|∇| < 1），否则会破面；`lipschitz`（默认 1.5）可调大。
- 体素：最细特征至少 2–3 个体素。总格数（包围盒/voxel）建议每轴 < 700。高模超过约 3M 三角会慢。
- 三角预算是最终文件大小的主要因素：约 6–7 KB / 千三角。

## 质量标准

1. 先对着真实文物 / 解剖结构想清楚比例，再动手；**每个模型至少看图修改 4 轮**，正面、3/4、侧面、背面、特写都要看。
2. 禁止“球和方块拼起来”的观感：主体要有连贯的大形、次级转折、三级细节（裂缝、磨损、锈、纹饰）。
3. 颜色不能均匀：凹处积垢，棱上磨亮，受水处有渍，局部生锈/长霉。颜色偏暗偏脏，绝不要鲜艳塑料感。
4. 用 `light=lamp` 再看一遍：玩家只有一盏头灯，形体要靠明暗读得出来，剪影要有威胁感。
