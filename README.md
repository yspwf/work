# 账户余额管理系统

## 项目开发思想

### 1. 架构设计理念

本项目采用 **分层架构** 设计，遵循现代后端开发的最佳实践：

- **控制器层（Controller）**：处理HTTP请求，参数验证，路由管理
- **服务层（Service）**：实现核心业务逻辑，事务处理
- **数据访问层（Repository）**：数据库交互，ORM映射
- **消息队列层**：异步任务处理，解耦业务流程
- **监控层**：请求链路追踪，性能监控

### 2. 核心设计原则

#### 2.1 并发安全设计
- **悲观锁机制**：使用数据库悲观写锁确保并发安全
- **分布式锁**：基于Redis的分布式锁，防止多实例竞争
- **用户ID排序**：对用户ID进行排序，避免死锁

#### 2.2 异步处理架构
- **消息队列**：使用Bull队列处理异步交易请求
- **任务状态管理**：完整的任务生命周期追踪
- **延迟重试**：失败任务的自动重试机制

#### 2.3 数据一致性保证
- **事务管理**：使用TypeORM事务确保数据原子性
- **余额检查**：支持可选的余额不足检查
- **高精度计算**：使用decimal.js处理金额计算，避免精度丢失

#### 2.4 可观测性设计
- **分布式追踪**：基于Span的请求链路追踪
- **任务状态监控**：实时查询任务执行状态
- **错误记录**：详细的错误信息和异常处理

## 项目使用

### 1. 环境要求

- Node.js >= 16.x
- PostgreSQL >= 12.x
- Redis >= 6.x
- NestJS CLI

### 2. 安装与启动

#### 2.1 安装依赖

```bash
pnpm install
```

#### 2.2 环境配置

创建 `.env` 文件：

```env
# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=hello2026
DB_NAME=admindata

# Redis配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

#### 2.3 启动应用

```bash
# 开发模式
npm run start:dev

# 生产模式
npm run build
npm run start:prod
```

应用将在 http://localhost:3000 启动。

### 3. API接口

#### 3.1 同步处理交易

```bash
POST /balance/transactions
```

**请求体**：
```json
{
  "transactions": [
    {
      "userId": "user123",
      "amount": 100.00
    },
    {
      "userId": "user456",
      "amount": -50.00
    }
  ],
  "checkBalance": true
}
```

**响应**：
```json
{
  "success": true,
  "message": "Transactions processed successfully"
}
```

#### 3.2 异步处理交易

```bash
POST /balance/transactions/async
```

**请求体**：
```json
{
  "transactions": [
    {
      "userId": "user123",
      "amount": 100.00
    }
  ],
  "checkBalance": true
}
```

**响应**：
```json
{
  "taskId": "uuid-string",
  "message": "Transaction request accepted"
}
```

#### 3.3 查询任务状态

```bash
GET /balance/tasks/:taskId
```

**响应**：
```json
{
  "taskId": "uuid-string",
  "status": "success",
  "result": "{\"success\":true,\"message\":\"Transactions processed successfully\"}",
  "errorMessage": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:01.000Z"
}
```

#### 3.4 查询用户余额

```bash
GET /balance/:userId
```

**响应**：
```json
{
  "userId": "user123",
  "balance": 100.00
}
```

### 4. 核心功能说明

#### 4.1 交易处理流程

1. **请求验证**：使用class-validator验证输入参数
2. **监控记录**：创建Span记录请求链路
3. **事务开始**：启动数据库事务
4. **并发控制**：获取用户余额锁
5. **余额检查**：验证余额是否充足（可选）
6. **余额更新**：执行余额变更
7. **交易记录**：保存交易明细
8. **事务提交**：提交数据库事务
9. **监控结束**：记录Span结束状态

#### 4.2 异步任务处理

1. **任务创建**：生成唯一任务ID，保存任务状态
2. **队列入队**：将任务发送到Bull队列
3. **消费者处理**：队列消费者执行交易处理
4. **状态更新**：实时更新任务状态
5. **结果查询**：提供任务状态查询接口

#### 4.3 并发安全保障

- **数据库锁**：使用`pessimistic_write`锁锁定用户余额记录
- **Redis锁**：异步任务使用Redis分布式锁
- **用户排序**：按userId排序，避免死锁
- **事务隔离**：使用数据库事务确保原子性

## 技术栈

- **框架**：NestJS 9.x
- **ORM**：TypeORM 0.3.x
- **数据库**：PostgreSQL
- **缓存/队列**：Redis + Bull
- **验证**：class-validator + class-transformer
- **日志**：自定义Span追踪
- **工具库**：decimal.js（高精度计算）

## 项目结构

```
src/
├── balance/              # 余额管理模块
│   ├── dto/              # 数据传输对象
│   ├── balance.controller.ts
│   ├── balance.module.ts
│   └── balance.service.ts
├── entities/             # 数据库实体
│   ├── balance-account.entity.ts
│   ├── balance-transaction.entity.ts
│   ├── span.entity.ts
│   └── transaction-task.entity.ts
├── processors/           # 队列处理器
│   └── transaction.processor.ts
├── span/                 # 监控模块
│   ├── span.module.ts
│   └── span.service.ts
├── app.module.ts         # 应用根模块
├── main.ts               # 应用入口
└── redis.server.ts       # Redis服务
```

## 总结

本项目是一个功能完整、架构清晰的账户余额管理系统，具备以下特点：

1. **高性能**：支持高并发交易处理
2. **高可靠**：完善的错误处理和重试机制
3. **可扩展**：模块化设计，易于扩展功能
4. **可观测**：完整的监控和追踪体系
5. **安全**：严格的输入验证和并发控制

该系统适用于需要处理大量交易请求、要求数据一致性和并发安全的金融应用场景。