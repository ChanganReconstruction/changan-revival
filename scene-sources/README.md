# Viewer 原始素材

这里存放对方交付的原始 HTML 和视频，建议按场景分目录，例如 `scene-sources/jianfusi/`。
除本说明外，整个目录不入 Git，也不会打进 Viewer 发布包。请保留原件备份，不在此处直接修改原始 HTML。

处理后的 HTML 放到 `build/scene-assets/`，不要覆盖原件。视频不需要处理，发布时使用原件。

从仓库根目录运行，递归处理本目录下所有 HTML，保留相对路径和文件名：

```sh
pnpm prepare:scene
```

已有输出会跳过；更新原件后，先移开对应的旧产物再重新生成。
