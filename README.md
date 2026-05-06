# AI 规划本

AI 规划本是一个用 Expo / React Native 做的移动端计划管理 App。它可以把自然语言里的日程、待办和习惯解析成结构化计划，再用于今日安排、打卡和复盘统计。

当前版本以本地存储为主，不需要登录；DeepSeek 配置由每个使用者在手机端自行填写。

## 功能

- 自然语言导入计划：识别日程、待办、习惯和重复规则
- 本地快速解析：常见日期表达会优先在本机解析，减少等待时间
- AI 辅助解析：复杂文本可调用 DeepSeek，解析前可在设置页填写 API Key
- 预览确认：导入前可编辑标题、时间、提醒、重复规则等字段
- 今日计划：区分待完成和已完成，支持一键标记完成
- 习惯打卡：按天记录习惯完成情况
- 复盘统计：日历回看、当天记录、习惯累计天数、本周完成率
- 本地提醒：在 APK 中可创建系统通知提醒
- 系统日历：可选择把日程类型写入手机日历
- 可选 Supabase 数据库：默认关闭，适合后续扩展云同步

## 技术栈

- Expo SDK 54
- React Native 0.81
- React 19
- TypeScript
- Zustand
- React Navigation
- AsyncStorage
- date-fns
- Zod

## 安装运行

```powershell
npm install
npx expo start -c --lan
```

手机安装 Expo Go 后，扫描终端二维码即可调试。

如果使用 Windows 的 `cmd`，进入项目目录可以用：

```bat
cd /d "D:\BaiduSyncdisk\大学\github项目\ai规划本\ai-plan-importer"
```

## DeepSeek 配置

打开 App 后进入 `设置`，填写：

- `DeepSeek API Key`
- `模型名称`
- `接口地址`

默认模型名是：

```txt
deepseek-v4-pro
```

默认接口地址是：

```txt
https://api.deepseek.com
```

Key 会保存在当前手机本地。不要把自己的个人 Key 写死进代码或 APK；分享给朋友时，让每个人填写自己的 Key。

## 环境变量

项目默认不需要 `.env`。如果要启用 Supabase 数据库，可以复制：

```powershell
Copy-Item .env.example .env
```

然后填写 Supabase 配置：

```env
EXPO_PUBLIC_USE_SUPABASE_DATA=true
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

不开启 Supabase 时，计划和打卡记录会保存在手机本地。

## APK 打包

项目已经包含 `eas.json`，preview 构建会生成 APK：

```powershell
npx eas build -p android --profile preview
```

首次使用 EAS 可能需要登录 Expo 账号并按提示创建项目。

## 常用命令

```powershell
npx tsc --noEmit
npx expo-doctor
npx expo export --platform android --output-dir .expo-export-check
```

## 项目结构

```txt
src/
  api/          数据读写、AI 解析
  components/   通用 UI 组件
  navigation/   底部 Tab 和页面栈
  screens/      今日、导入、复盘、打卡、设置等页面
  stores/       Zustand 状态管理
  types/        类型定义
  utils/        日期、重复规则、通知、日历工具
supabase/
  migrations/   可选数据库结构
```

## 隐私说明

- 默认不登录，不上传计划数据
- DeepSeek Key 保存在使用者自己的手机本地
- 只有点击解析时，导入文本才会发送到配置的 DeepSeek 接口
- 如果开启 Supabase，计划数据会写入你配置的 Supabase 项目

## License

MIT
