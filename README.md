# database-system
for class projects

## 遗迹智库 · 面向生成式人工智能的文化遗产数据库

[在线用户版](https://yiji-heritage-114.pages.dev/)　[管理员入口](https://yiji-heritage-114.pages.dev/#admin)　[个人可编辑版](https://shizhi-atpku.github.io/database-system/)　[莫高窟版本对照](https://shizhi-atpku.github.io/database-system/#versions/1)

当前收录 50 篇名录导读和 50 篇地方专题，共 100 篇文献，覆盖 50 个遗产主题。每篇导读有 6 个片段，专题有 14 个片段。初始共 208 个版本、1252 个片段，1000 个片段进入现行检索。文献来源、处理版本、切分片段、词频、向量、检索结果、生成配置、回答轮次、引用和评测标注存于 25 张表。网页上的数字由数据库查询。参考来源可从每篇文献打开。正文根据世界遗产中心、非遗名录和文旅部门的材料整理。编写组、前三版历史稿及早期采集任务为课程样例。专题图片仅作示意。

可以对读[莫高窟第 17 窟](https://yiji-heritage-114.pages.dev/#read/51)与[莫高窟导读](https://yiji-heritage-114.pages.dev/#read/1)，也可阅读[北京中轴线](https://yiji-heritage-114.pages.dev/#read/46)、[昆曲](https://yiji-heritage-114.pages.dev/#read/48)。文末列出参考来源，问答页可从引文定位到段落。

## 用户与管理员

- 用户版有问答工作台、回答与引用、文献库和数据表。点开引用可核对生成时使用的片段，也能转到当前文献。个人提问按浏览器会话隔离。
- 管理员在可信浏览器打开管理入口，点击“使用本机登录”。进入数据管理，可维护文献、专题、来源、责任者和测试题。操作日志记录授权设备、时间、原因和变更前后。点击“版本对照”核对每次发布的题名、专题、片段和内容。
- 删除文献会将其移入回收站，新检索不再使用它。还原旧稿或恢复被删除文献均会生成新版本，旧回答仍绑定原片段。被外键引用的基础记录不能直接删除。
- 新设备先打开管理入口，复制页面显示的设备编号。在可信浏览器登录后进入“数据管理 → 授权设备 → 授权新设备”，核对编号并添加。仅授权本人掌控的浏览器配置，退出管理端不会撤销设备。首次授权及恢复方法见[技术文档](docs/系统技术文档.md#管理员授权与审计)。
- GitHub Pages 与离线 HTML 是独立的个人演示库，修改仅保存在当前浏览器，不会修改正式库。

## 十分钟课堂汇报与演示

1. 用 3 分钟通过 PPT 说明应用背景、数据库关系和版本管理。随后在问答工作台输入“敦煌壁画体现了怎样的文化交流？”
2. 用 2 分钟登录管理端，打开版本记录。对照 v1 和 v2 的新增正文，再对照 v2 和 v3 的相同正文摘要及不同片段边界。对照 v3 和 v4 的内容增补。点“藏经洞 · 更新前后”比较同一问句在 v3 和现行语料上的证据。打开归档请求，查看证据从不足到合并引用、再到独立引用的变化。
3. 用 2 分钟在个人可编辑版新建版本，加入一段文字，填写说明并发布。回看旧回答，核对其片段号。选择旧版并恢复，验证恢复也会产生新版本。
4. 用 2 分钟比较关键词、语义与混合检索。用“福建土楼与开平碉楼怎样发挥防御功能？”演示多文献证据。打开片段看词频、输入摘要和向量，复制上下文 JSON。查看回答轮次。
5. 用 1 分钟在采集记录中筛选失败任务，打开模型配置与数据表，最后展示 156 道标注题、40 道回归题及 12 道留出题的结果。

## 启动与复现

- Windows 安装 Node.js 24 和 MySQL 8.0.17 以上版本，双击 `Start-MySQL.cmd`。默认地址为 http://127.0.0.1:18114/ 。自动创建独立命名管道实例，默认资料在 `runtime/mysql-v2`。路径含中文时会在最近的英文父目录下使用 `.yiji-runtime`，窗口显示实际路径。也可以用 MYSQL_DEMO_HOME 指定独立英文目录。关闭时用 Ctrl+C。启动器不使用已装服务的数据目录，无须填写原有数据库密码。
- 使用已有 MySQL 实例时请先选空白环境。按顺序运行 `sql/01_schema.sql`、`sql/02_seed.sql`、`sql/03_queries.sql`、`sql/04_workflow.sql`。脚本会创建 `database_114`，如有同名库应停止执行。配置 mysql 客户端登录路径 yiji，设置 DB_DRIVER=mysql 后运行 `node server/start.mjs`。自定义配置可使用 MYSQL_DEFAULTS_FILE 环境变量。
- 无 MySQL 时双击 `Start-SQLite.cmd`，或执行 `node server/start.mjs`。此模式使用 Node.js 内置 SQLite。本机 MySQL 与 SQLite 均从启动窗口获取首次授权码，管理入口与正式版一致。
- 不安装数据库可使用 GitHub Pages。浏览器版将 SQLite 副本保存在本机 IndexedDB。若浏览器禁止持久化，页面显示临时模式。旧版浏览器历史不自动迁入新版。直接离线演示请打开构建生成的 `portable/heritage.html`。
- 重新生成数据及网站运行 `node scripts/seed.mjs`、`node scripts/build.mjs`。已有数据库和浏览器副本不会自动被覆盖。打包 Pages 用 `python scripts/pack-pages.py`。生产项目绑定 D1 变量 DB，在空库应用 `drizzle/0000_initial.sql`，可选 Workers AI 变量 AI，绑定后重新部署。首次 API 调用自动写入样例。
- 构建后运行 `npm test` 和 `npm run validate`，分别核对原始教学库与当前版本。Windows 的 `Start-MySQL.cmd --test` 使用独立测试实例同时校验约束和业务流程。版本测试会写入样例，勿对正式库直接运行。

## 文献更新

`data/catalog.json` 和 `sql/02_seed.sql` 对应原 36 篇的历史数据。当前文本见 `data/edition.json` 和 `data/studies.json`。专题独立编号，引用中可区分地方资料、主项目名录和对读项目。本地服务启动、浏览器副本打开或云端首次 API 请求时，`shared/edition.mjs` 分两次事务更新文献、索引、采集和标注。管理版同步写入逐篇日志。重复启动不再写入，已自行修改或下架的原文保留原状。只执行原始教学 SQL 会看到扩充前的数据。

## 接入生成模型

对服务端发送 `POST /api/context`，请求体为 `{"q":"宣纸的原料有哪些？","mode":"混合","top":6}`，内容类型为 application/json。返回片段文字、来源、版本号和字符区间。访客使用当前版本。管理员或个人副本可传 snapshot 值 1、2、3 查询教学快照。该接口不写入历史。GitHub Pages 通过本机 SQLite 运行同一逻辑，供浏览器内调用。

`POST /api/search` 保存请求、候选、回答与引用。`GET /api/trace?id=1` 回放样例。管理员通过 `GET /api/versions?id=1` 读取某篇文献的全部版本。以相同会话向 `POST /api/regenerate` 提交 id 和 style 可以用原证据再生成一轮。HTTP 客户端需保存会话 Cookie。匿名会话彼此隔离，公开样例只读。不要输入隐私信息。清除历史会删除该会话的请求、回答与引用。

线上优先使用服务端密钥 DEEPSEEK_API_KEY 接入 DeepSeek Flash，北京时间每日全站最多调用 50 次。后端也可使用 Workers AI，或通过服务端环境变量 LLM_URL、LLM_KEY、LLM_MODEL 连接兼容的 HTTPS 聊天补全接口。配置外部模型后，问题与选中证据会发送给模型。无模型、接口不可用或引用编号校验失败时，页面明确显示原文摘编。检索用领域概念向量，当前为 92 维，教学快照保留原有 78 维。模型回答仍需对照原文核实。

D1 的新文献和新版本把每段完整的词频保存在辅助表 `term_pack`，按编码配置和输入摘要复用。旧片段继续读取 `chunk_keyword`。首次写入新版本时自动创建辅助表，无需重导旧库。原有 25 张业务表、MySQL 和离线版的逐词存储保持不变。数据表页单列复用索引的份数。运行 `node tests/term-pack.mjs` 可比较两种存储的词频、检索结果和实际插入记录数。

D1 每日读写额度耗尽时，接口返回 HTTP 429、`D1_DAILY_LIMIT`、UTC 重置时刻 `resetAt` 和 `Retry-After` 秒数。按[平台计费说明](https://developers.cloudflare.com/d1/platform/pricing/)在北京时间每天 08:00 重置。管理员新增与审计在同一事务中完成，失败后核对设备列表，再于重置后重试。

[技术文档与测试结果](docs/系统技术文档.md)　[数据库设计与字段字典](docs/数据库设计.md)　[全库 ER 图](docs/ER.svg)　[原始 SQL 修改对照](sql/changes.diff)　[sql.js 许可](vendor/LICENSE.txt)
