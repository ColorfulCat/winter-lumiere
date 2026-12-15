# 冬夜星树 · Winter Lumière

[在线体验](https://winter-lumiere.vercel.app)

雪山湖畔的互动圣诞树。轻触夜空可以放烟花，开启「蝴蝶」后，蝴蝶会停在星顶，点亮环绕树身的灯带，在湖面激起金色涟漪。

## 本地运行

直接打开 `index.html`，或在项目根目录运行以下命令。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

然后在浏览器打开 [本地页面](http://127.0.0.1:8000)。网站使用原生 JavaScript 和 Canvas，无需安装依赖或运行构建命令。

## 项目结构

- `index.html` 和 `styles.css` 负责页面结构、背景和响应式菜单。
- `controls.js` 处理点击、触控、全屏和偏好记忆。
- `scene.js` 绘制粒子树、星顶、灯带与湖面，并控制动画时序。
- `sky.js`、`snow.js` 和 `fireworks.js` 绘制星空、蝴蝶、雪花和烟花。
- `assets/` 保存适配横屏和竖屏的两张湖景背景图。
