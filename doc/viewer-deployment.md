# Viewer 静态部署

开发机负责构建和素材预处理，服务器只用 Nginx 提供静态文件。不需要在服务器上安装 Node.js、pnpm 或 Git，也不需要服务器访问 GitHub。可以先部署全城页面，再接入视频和 3DGS。

## 1. 在开发机打包

在仓库根目录运行：

```sh
# 首次准备依赖
pnpm install --frozen-lockfile

# 打包全城前端，不含场景配置、视频或 3DGS
pnpm package:viewer

# 如需部署庭院，递归处理 scene-sources/ 下的 HTML
pnpm prepare:scene
```

`pnpm package:viewer` 使用 `tar`，产物是 `build/changan-viewer.tar.gz`。只部署全城时，只需上传这个压缩包。

以荐福寺为例，原件放在 `scene-sources/jianfusi.html`，发布版生成到 `build/scene-assets/jianfusi.html`。处理命令不修改原件，不处理视频，并会跳过已有输出。原始 HTML 有更新时，先移开旧的发布版，再重新处理。接入庭院时，上传**处理后的 HTML** 和**原始视频** `jianfusi.mp4`。

以下服务器命令假设上传目录为 `~/changan/`。

## 2. 在服务器部署全城 Viewer

将 `SITE` 改为 Nginx 当前配置里的实际 `root`。如果全城页面已经能打开，可跳过本节。

```sh
SITE=/var/www/changan-viewer

sudo install -d -m 755 "$SITE"
sudo tar -xzf "$HOME/changan/changan-viewer.tar.gz" -C "$SITE"
```

如果还没配置独立站点，可在 Nginx 已启用的配置目录（例如 `/etc/nginx/conf.d/`）新增 `changan-viewer.conf`。以下示例使用 `8080` 端口，`root` 要与上面的 `SITE` 一致：

```nginx
server {
    listen 8080;
    server_name _;

    root /var/www/changan-viewer;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

仅在修改 Nginx 配置后检查并重载：

```sh
sudo nginx -t && sudo systemctl reload nginx
```

浏览器打开 `http://服务器IP:8080/`，检查全城画面、地标和漫游。只部署全城时，`assets.config.json` 不存在是预期行为。

## 3. 接入或更新庭院素材

在同一个终端执行；如果换了终端，先重新设置 `SITE`：

```sh
SITE=/var/www/changan-viewer

sudo install -d -m 755 "$SITE/changan-assets"
sudo install -m 644 "$HOME/changan/jianfusi.html" "$HOME/changan/jianfusi.mp4" \
  "$SITE/changan-assets/"
```

首次接入时，在站点根目录创建 `assets.config.json`。以下命令会覆盖该文件；如已有其他场景，请编辑原文件并合并，不要直接覆盖：

```sh
sudo tee "$SITE/assets.config.json" >/dev/null <<'JSON'
{
    "baseUrl": "/changan-assets/",
    "scenes": {
        "jianfusi-courtyard": {
            "sceneUrl": "jianfusi.html",
            "videoUrl": "jianfusi.mp4"
        }
    }
}
JSON
```

如果只部署 HTML，安装时不传 `.mp4`，配置里也去掉 `videoUrl`，并删掉 `sceneUrl` 行尾的逗号。
如果只替换同名素材，不必改配置。更新静态文件不用重载 Nginx，也不用重建 Viewer。

## 4. 验收

在服务器检查是否能访问；如实际端口不是 `8080`，请替换端口：

```sh
curl -I http://127.0.0.1:8080/
curl -fsS http://127.0.0.1:8080/assets.config.json
curl -I http://127.0.0.1:8080/changan-assets/jianfusi.html
curl -I http://127.0.0.1:8080/changan-assets/jianfusi.mp4
```

仅部署全城时只检查第一条；未部署视频时跳过最后一条。最后在实际访问的电脑上刷新 Viewer，点「小雁塔 → 进入庭院」，检查视频、首帧切换和返回长安。

如果庭院仍然超时，用同一台电脑直接打开 `http://服务器IP:8080/changan-assets/jianfusi.html`，确认它能否独立进入漫游，并核对站点上是最新的发布版，而不是原始 HTML。
