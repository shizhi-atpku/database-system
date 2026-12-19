# database-system
for class projects

## 遗迹智库 · 面向生成式人工智能的文化遗产数据库

[在线问答与共享语料](https://yiji-heritage-114.pages.dev/)　[个人可编辑版](https://shizhi-atpku.github.io/database-system/)　[三个版本对照](https://shizhi-atpku.github.io/database-system/#versions/1)

以 36 篇中文导读作为样例语料。文献来源、处理版本、切分片段、词频、向量、检索结果、生成配置、回答轮次、引用和评测标注存于 25 张表。网页上的数字由数据库查询。参考来源可从每篇文献打开。导读、模拟编写组、时间、历史稿与采集任务是课程演示数据。

## 十分钟课堂汇报与演示

1. 用 3 分钟通过 PPT 说明应用背景、数据库关系和版本管理。随后在问答工作台输入“敦煌壁画体现了怎样的文化交流？”
2. 用 2 分钟打开版本记录。对照 v1 和 v2 的新增正文，再对照 v2 和 v3 的相同正文摘要及不同片段边界。打开首页的三次归档请求，查看证据从不足到合并引用、再到独立引用的变化。
3. 用 2 分钟在个人可编辑版新建版本，加入一段文字，填写说明并发布。回看旧回答，核对其片段号。选择旧版并恢复，验证恢复也会产生新版本。
4. 用 2 分钟比较关键词、语义与混合检索。用“福建土楼与开平碉楼怎样发挥防御功能？”演示多文献证据。打开片段看词频、输入摘要和向量，复制上下文 JSON。查看回答轮次。
5. 用 1 分钟在采集记录中筛选失败任务，打开模型配置与数据表，最后展示 42 道题、3 种算法的评测结果。

## 启动与复现

- Windows 安装 Node.js 24 和 MySQL 8.0.17 以上版本，双击 `Start-MySQL.cmd`。默认地址为 http://127.0.0.1:18114/ 。自动创建独立命名管道实例，默认资料在 `runtime/mysql-v2`。路径含中文时会在最近的英文父目录下使用 `.yiji-runtime`，窗口显示实际路径。也可以用 MYSQL_DEMO_HOME 指定独立英文目录。关闭时用 Ctrl+C。启动器不使用已装服务的数据目录，无须填写原有数据库密码。
- 使用已有 MySQL 实例时请先选空白环境。按顺序运行 `sql/01_schema.sql`、`sql/02_seed.sql`、`sql/03_queries.sql`、`sql/04_workflow.sql`。脚本会创建 `database_114`，如有同名库应停止执行。配置 mysql 客户端登录路径 yiji，设置 DB_DRIVER=mysql 后运行 `node server/start.mjs`。自定义配置可使用 MYSQL_DEFAULTS_FILE 环境变量。
- 无 MySQL 时双击 `Start-SQLite.cmd`，或执行 `node server/start.mjs`。此模式使用 Node.js 内置 SQLite。仅绑定本机时默认启用编辑。若对外部署，保持共享语料只读。
- 不安装数据库可使用 GitHub Pages。浏览器版将 SQLite 副本保存在本机 IndexedDB。若浏览器禁止持久化，页面显示临时模式。旧版浏览器历史不自动迁入新版。直接离线演示请打开构建生成的 `portable/heritage.html`。
- 重新生成数据及网站运行 `node scripts/seed.mjs`、`node scripts/build.mjs`。已有数据库和浏览器副本不会自动被覆盖。打包 Pages 用 `python scripts/pack-pages.py`。生产项目绑定 D1 变量 DB，在空库应用 `drizzle/0000_initial.sql`，可选 Workers AI 变量 AI，绑定后重新部署。首次 API 调用自动写入样例。
- 自测运行 `node tests/check.mjs`、`node tests/versions.mjs` 和 `node tests/worker.mjs`。Windows 的 `Start-MySQL.cmd --test` 使用独立测试实例同时校验约束和业务流程。版本测试会写入样例，勿对正式库直接运行。

## 接入生成模型

对服务端发送 `POST /api/context`，请求体为 `{"q":"宣纸的原料有哪些？","mode":"混合","top":6}`，内容类型为 application/json。返回片段文字、来源、版本号和字符区间。可传 snapshot 值 1、2、3 查询三个教学快照，默认 0 表示当前。该接口不写入历史。GitHub Pages 通过本机 SQLite 运行同一逻辑，供浏览器内调用。

`POST /api/search` 保存请求、候选、回答与引用。`GET /api/trace?id=1` 回放样例。`GET /api/versions?id=1` 读取某篇文献的全部版本。以相同会话向 `POST /api/regenerate` 提交 id 和 style 可以用原证据再生成一轮。HTTP 客户端需保存会话 Cookie。匿名会话彼此隔离，公开样例只读。不要输入隐私信息。清除历史会删除该会话的请求、回答与引用。

后端可使用 Workers AI，或通过服务端环境变量 LLM_URL、LLM_KEY、LLM_MODEL 连接兼容的 HTTPS 聊天补全接口。配置外部模型后，问题与选中证据会发送给模型。无模型、接口不可用或引用编号校验失败时，页面明确显示原文摘编。检索使用 78 维领域概念向量，非通用神经网络嵌入。模型回答仍需对照原文核实。

[技术文档与测试结果](docs/系统技术文档.md)　[数据库设计与字段字典](docs/数据库设计.md)　[全库 ER 图](docs/ER.svg)　[原始 SQL 修改对照](sql/changes.diff)　[sql.js 许可](vendor/LICENSE.txt)
