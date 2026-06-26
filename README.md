# 考霸斩 - AI 大学生考试复习助手

上传 PDF 课件，AI 自动解析知识点并生成题库，百词斩式刷题，智能错题本。

## 功能

- **PDF 上传**：单个文件，最大 20MB，存储到服务器
- **PDF 解析**：提取全部文字层文本
- **图片 OCR**：识别 PDF 内嵌图片中的文字（Tesseract.js）
- **扫描版 PDF**：文字层稀少时自动整页 OCR
- **文档库**：解析结果保存到 Document 表（id / name / upload_time / raw_text）
- **AI 出题**：单选、多选、判断、简答四种题型（需配置 OpenAI API）
- **刷题模式**：百词斩风格卡片式答题
- **错题本**：自动记录错题，支持标记掌握

## 快速开始

```bash
# 安装依赖
npm install

# 初始化数据库
npm run db:push

# 配置 AI（可选，不配置则使用演示模式）
cp .env.example .env
# 编辑 .env，填入 OPENAI_API_KEY

# 启动开发服务器
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

## 环境变量

| 变量 | 说明 |
|------|------|
| `DATABASE_URL` | SQLite 数据库路径，默认 `file:./prisma/dev.db` |
| `OPENAI_API_KEY` | OpenAI API 密钥（可选） |
| `OPENAI_BASE_URL` | API 地址，兼容 OpenAI 格式的服务 |
| `OPENAI_MODEL` | 模型名称，默认 `gpt-4o-mini` |

未配置 `OPENAI_API_KEY` 时，系统会使用演示模式，基于 PDF 文本生成示例题目。

## 技术栈

- Next.js 16 + React 19 + Tailwind CSS 4
- Prisma 6 + SQLite
- pdf-parse（PDF 文本提取）
- OpenAI API（知识点提取 & 题目生成）

## 项目结构

```
src/
├── app/
│   ├── page.tsx              # 首页
│   ├── upload/               # PDF 上传（单文件 20MB）
│   ├── documents/            # 文档库 & 解析详情
│   ├── materials/            # 课件列表 & 详情
│   ├── quiz/[materialId]/    # 刷题模式
│   ├── wrong-answers/        # 错题本
│   └── api/
│       ├── documents/        # PDF 上传 & 解析 API
│       └── materials/        # AI 出题 API
├── components/               # UI 组件
└── lib/
    ├── pdf.ts                # PDF 文本提取 + OCR
    └── document.ts           # 上传校验（20MB 限制）
```

## Document 数据结构

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | String | 主键 |
| `name` | String | 文档名称 |
| `upload_time` | DateTime | 上传时间 |
| `raw_text` | String | 解析后的全部文本（含 OCR） |
