# 演讲排班系统部署指南 (小白保姆级教程)

本指南专为新手设计，将手把手教您如何将系统部署到 Ubuntu 服务器上。

**您的专属配置信息：**
- **域名**: `your-domain.com`
- **安全密钥 (SECRET_KEY)**: `your_secret_key_here_change_in_production`

---

## 0. 准备工作 (在您的 Windows 电脑上)

在开始之前，您需要准备两个工具：
1.  **SSH 客户端**: 用于连接服务器输入命令。推荐下载 **PuTTY** 或直接使用 Windows 自带的 CMD/PowerShell (`ssh root@ip地址`)。
2.  **文件传输工具**: 用于把代码文件传到服务器。推荐下载 **FileZilla** 或 **WinSCP**。

---

## 1. 连接服务器并安装环境

首先，我们需要在服务器上安装 Node.js，这是运行我们程序的运行环境。

1.  **连接服务器**: 使用 SSH 工具登录您的 Ubuntu 服务器。
2.  **更新系统**: 输入以下命令并回车（确保系统软件是最新的）：
    ```bash
    sudo apt update && sudo apt upgrade -y
    ```
3.  **安装 Node.js**: 我们使用官方推荐的方式安装 Node.js v18：
    ```bash
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
    ```
4.  **验证安装**: 输入 `node -v`，如果看到类似 `v18.x.x` 的输出，说明安装成功！

---

## 2. 上传代码并部署后端

后端是系统的核心，负责存取数据。

### 2.1 上传代码
1.  打开 **FileZilla** 或 **WinSCP**，连接到您的服务器。
2.  在服务器上创建一个文件夹存放代码，例如 `/var/www/speech-system`。
    - 您可以在终端输入 `mkdir -p /var/www/speech-system` 来创建。
3.  **重要步聚**：将您本地电脑上的 `server` 文件夹和 `client` 文件夹上传到服务器的 `/var/www/speech-system` 目录下。
    - **注意**：**不要**上传 `node_modules` 文件夹（这个文件夹里有成千上万个小文件，上传非常慢，我们稍后在服务器上重新下载）。

上传完成后，服务器的文件结构应该是这样的：
```
/var/www/speech-system/
├── client/
└── server/
```

### 2.2 安装后端依赖
回到 SSH 终端（黑窗口）：

1.  进入后端目录：
    ```bash
    cd /var/www/speech-system/server
    ```
2.  安装依赖包（这会自动下载刚才没上传的 node_modules）：
    ```bash
    npm install
    ```
3.  安装进程管理工具 PM2（它可以让您的程序在后台一直运行，即使您关闭了窗口）：
    ```bash
    sudo npm install -g pm2
    ```

### 2.3 配置后端环境
我们需要告诉后端它的密码是什么。

1.  创建配置文件：
    ```bash
    nano .env
    ```
    *(nano 是一个简单的文本编辑器)*
2.  将以下内容复制并粘贴进去（**已填好您的随机密钥**）：
    ```env
    PORT=3000
    HOST=127.0.0.1
    NODE_ENV=production
    SECRET_KEY=your_secret_key_here_change_in_production
    REFRESH_SECRET_KEY=your_refresh_secret_key_here_change_in_production
    BACKUP_RETENTION_DAYS=7
    ALLOWED_ORIGINS=https://your-domain.com
    ```
3.  保存并退出：按下 `Ctrl + O`，然后 `Enter` 确认保存，最后按下 `Ctrl + X` 退出。

### 2.4 启动后端
```bash
pm2 start server.js --name "speech-api"
```
如果看到一个列表出现，且 status 是 `online`（绿色），说明后端启动成功了！

为了防止服务器重启后服务掉线，执行：
```bash
pm2 save
pm2 startup
```
*(注：如果 pm2 startup 提示您执行一行命令，请复制那行命令并执行它)*

---

## 3. 部署前端 (网站界面)

前端是用户看到的界面。我们需要把它“编译”成浏览器能看懂的静态文件。

### 3.1 安装依赖并构建
1.  进入前端目录：
    ```bash
    cd /var/www/speech-system/client
    ```
2.  安装依赖：
    ```bash
    npm install
    ```
3.  **构建网站**: 这一步非常关键，我们需要告诉前端去哪里找后端 API。
    输入以下命令（如果您是在同一台服务器部署，API地址通常是 /api）：
    ```bash
    export VITE_API_URL=/api
    npm run build
    ```
    等待几十秒，完成后会生成一个 `dist` 文件夹，里面就是做好的网站文件。

---

## 4. 配置 Nginx (Web服务器)

Nginx 就像一个大管家，它负责接收用户的访问请求 (your-domain.com)，然后把网页展示给用户。

### 4.1 安装 Nginx
```bash
sudo apt install nginx -y
```

### 4.2 编写配置
1.  创建一个新的配置文件：
    ```bash
    sudo nano /etc/nginx/sites-available/speech-system
    ```
2.  **复制并粘贴以下内容**（已配置好您的域名）：

    ```nginx
    server {
        # 监听 80 端口 (HTTP 默认端口)
        listen 80;
        
        # 您的域名
        server_name your-domain.com;

        # 网站文件在哪里
        root /var/www/speech-system/client/dist;
        index index.html;

        # 前端路由支持 (SPA)
        location / {
            try_files $uri $uri/ /index.html;
        }

        # 后端接口转发 (核心配置)
        # 作用：把以 /api 开头的请求转给我们在 3000 端口运行的后端程序
        location /api/ {
            proxy_pass http://localhost:3000/api/;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_cache_bypass $http_upgrade;
        }
    }
    ```
3.  保存并退出 (`Ctrl + O`, `Enter`, `Ctrl + X`)。

### 4.3 启用并重启
```bash
# 建立软链接（启用这个配置）
sudo ln -s /etc/nginx/sites-available/speech-system /etc/nginx/sites-enabled/

# 检查有没有写错
sudo nginx -t
# (如果您看到 successful 就可以继续)

# 重启 Nginx 让配置生效
sudo systemctl restart nginx
```

---

## 5. 升级 HTTPS (SSL 证书)

因为您使用了 **Cloudflare** 代理，我们将使用 Certbot 来申请证书，并配置 Nginx 自动使用 HTTPS。

### 5.1 Cloudflare 设置 (非常重要！)

**在执行任何操作之前，请务必先修改 Cloudflare 设置：**

1.  登录 Cloudflare 后台。
2.  进入 SSL/TLS 设置页面。
3.  将加密模式 (Encryption Mode) 改为 **Full** 或 **Full (Strict)**。
    -   **⚠️ 警告**：如果保持在 Flexible 模式，在这个教程做完后，您的网站会打不开（出现重定向循环）。

### 5.2 安装 Certbot

Certbot 是一个免费的工具，可以自动帮我们申请和续期证书。

```bash
sudo apt install certbot python3-certbot-nginx -y
```

### 5.3 自动配置 HTTPS

运行以下命令，Certbot 会自动修改我们刚才写的 Nginx 配置：

```bash
sudo certbot --nginx -d your-domain.com
```

-   系统会提示您输入邮箱（用于紧急通知），输入您的邮箱即可。
-   同意服务条款 (输入 `Y`)。
-   **重要**：如果问您是否要重定向 HTTP 到 HTTPS (Redirect HTTP to HTTPS)，请选择 **2 (Redirect)**。

### 5.4 验证自动续期

Let's Encrypt 的证书有效期是 90 天，但 Certbot 会自动帮您续期。我们可以模拟运行一次来确保它能工作：

```bash
sudo certbot renew --dry-run
```

如果看到 "Congratulations, all simulated renewals succeeded"，说明自动续期已经设置好了！您的证书将会永久自动更新。

---

## 6. 大功告成！

现在，打开浏览器访问：
👉 **https://your-domain.com**

您应该能看到一把小锁头🔒，说明网站已经安全了。

### 6.1 更新代码（日常维护）

当您在本地开发完成并推送到 GitHub 后，如何在服务器上更新？

1.  **拉取最新代码**
    ```bash
    cd /var/www/speech-system
    # 假设如果使用了 git (推荐)
    git pull
    
    # 如果是手动上传:
    # 请重新上传 client 和 server 文件夹覆盖原文件（排除 node_modules）
    ```

2.  **更新依赖 (重要)**
    如果增加了新功能（如多语言支持），通常需要更新依赖：
    ```bash
    # 更新前端依赖
    cd /var/www/speech-system/client
    npm install
    
    # 更新后端依赖
    cd /var/www/speech-system/server
    npm install
    ```

3.  **重新构建前端**
    ```bash
    cd /var/www/speech-system/client
    npm run build
    ```

4.  **重启后端**
    ```bash
    pm2 restart speech-api
    ```

### 6.2 常用维护命令
- **后端报错了？看日志**: `pm2 logs speech-api`
- **查看后端状态**: `pm2 status`
