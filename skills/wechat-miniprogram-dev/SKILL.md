---
name: wechat-miniprogram-dev
description: 微信小程序开发指导与工作流。用于设计、开发、调试或评审微信小程序（原生或框架），涉及项目结构、框架规则、组件与 API 使用、配置、性能与隐私合规、工具选型与发布准备。
---

# 微信小程序开发

## 概述
减少查找官方文档的时间，提供结构检查、API/组件分类速查和可执行的开发流程。以官方文档为准。

## 快速使用
- 明确目标：原生/框架、是否云开发、最低基础库版本。
- 按业务方向选 API/组件：`references/business-scenarios.md`。
- 核对项目结构与配置：`references/project-structure.md`。
- 按框架规则实现页面与组件：`references/framework-basics.md`。
- 选择 API/组件并按授权流程使用：`references/api_reference.md`、`references/components-reference.md`。
- 应用性能与隐私清单：`references/performance-privacy.md`。
- 选型与验证工具链：`references/tools.md`。

## 工作流
1. 明确需求范围（新功能、修复、审查、迁移）。
2. 搭建或核对结构与配置（app.json/pages/组件注册/分包）。
3. 编写页面与组件逻辑（生命周期、数据绑定、事件）。
4. 接入 API 与开放能力（权限申请、错误处理、版本兼容）。
5. 对照性能与隐私要求（包体、渲染、数据采集合规）。
6. 在开发者工具验证，必要时接入 CI。

## 资源索引
- `references/business-scenarios.md`：按业务方向映射 API/组件与注意事项。
- `references/api_reference.md`：官方文档入口与 API 分类速查（含示例）。
- `references/components-reference.md`：组件分类速查与常见组件清单（含示例）。
- `references/project-structure.md`：目录结构、配置与分包要点。
- `references/framework-basics.md`：生命周期、渲染与组件开发基础。
- `references/framework-uni-app.md`：uni-app 目录结构/生命周期/配置要点。
- `references/framework-taro.md`：Taro 目录结构/生命周期/配置要点。
- `references/performance-privacy.md`：性能与隐私合规清单。
- `references/tools.md`：官方工具与常见框架选型。
- `scripts/example.py`：原生项目结构检查脚本（在小程序根目录运行）。
- `assets/example_asset.txt`：原生最小脚手架示例。