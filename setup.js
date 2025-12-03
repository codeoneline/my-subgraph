// setup.js - 自动创建 Subgraph 项目的脚本
const fs = require('fs');
const path = require('path');

// 配置信息
const config = {
  projectName: 'simple-token-subgraph',
  contractAddress: '0x99ffc9F4AdBBB0E292d6A2EF9f56E3c3196226F3', // 替换为你的合约地址
  startBlock: 40064648, // 替换为合约部署的区块号
  network: 'wanchain-testnet'
};

// 创建项目目录结构
function createProjectStructure() {
  const dirs = [
    config.projectName,
    `${config.projectName}/abis`,
    `${config.projectName}/src`,
    `${config.projectName}/generated`
  ];

  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`✅ 创建目录: ${dir}`);
    }
  });
}

// schema.graphql
const schemaContent = `type Transfer @entity {
  id: ID!
  from: Bytes!
  to: Bytes!
  value: BigInt!
  timestamp: BigInt!
  blockNumber: BigInt!
  transactionHash: Bytes!
}

type TokenHolder @entity {
  id: ID!
  balance: BigInt!
  transferCount: BigInt!
  firstTransferTimestamp: BigInt!
  lastTransferTimestamp: BigInt!
}

type TransferStats @entity {
  id: ID!
  totalTransfers: BigInt!
  totalVolume: BigInt!
  uniqueHolders: BigInt!
}`;

// subgraph.yaml
const subgraphYamlContent = `specVersion: 0.0.5
schema:
  file: ./schema.graphql
dataSources:
  - kind: ethereum
    name: SimpleToken
    network: ${config.network}
    source:
      address: "${config.contractAddress}"
      abi: SimpleToken
      startBlock: ${config.startBlock}
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - Transfer
        - TokenHolder
        - TransferStats
      abis:
        - name: SimpleToken
          file: ./abis/SimpleToken.json
      eventHandlers:
        - event: Transfer(indexed address,indexed address,uint256)
          handler: handleTransfer
      file: ./src/mapping.ts`;

// SimpleToken ABI
const abiContent = [
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "name": "from",
        "type": "address"
      },
      {
        "indexed": true,
        "name": "to",
        "type": "address"
      },
      {
        "indexed": false,
        "name": "value",
        "type": "uint256"
      }
    ],
    "name": "Transfer",
    "type": "event"
  },
  {
    "constant": true,
    "inputs": [
      {
        "name": "account",
        "type": "address"
      }
    ],
    "name": "balanceOf",
    "outputs": [
      {
        "name": "",
        "type": "uint256"
      }
    ],
    "type": "function"
  }
];

// mapping.ts (AssemblyScript)
const mappingContent = `import { Transfer as TransferEvent } from "../generated/SimpleToken/SimpleToken"
import { Transfer, TokenHolder, TransferStats } from "../generated/schema"
import { BigInt, Address } from "@graphprotocol/graph-ts"

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000"
const STATS_ID = "global"

export function handleTransfer(event: TransferEvent): void {
  // 创建 Transfer 实体
  let transferId = event.transaction.hash.toHex() + "-" + event.logIndex.toString()
  let transfer = new Transfer(transferId)
  
  transfer.from = event.params.from
  transfer.to = event.params.to
  transfer.value = event.params.value
  transfer.timestamp = event.block.timestamp
  transfer.blockNumber = event.block.number
  transfer.transactionHash = event.transaction.hash
  
  transfer.save()

  // 更新发送方 (排除铸币)
  if (event.params.from.toHexString() != ZERO_ADDRESS) {
    updateTokenHolder(
      event.params.from, 
      event.params.value, 
      false,
      event.block.timestamp
    )
  }
  
  // 更新接收方 (排除销毁)
  if (event.params.to.toHexString() != ZERO_ADDRESS) {
    updateTokenHolder(
      event.params.to, 
      event.params.value, 
      true,
      event.block.timestamp
    )
  }

  // 更新全局统计
  updateStats(event.params.from, event.params.to, event.params.value)
}

function updateTokenHolder(
  address: Address, 
  value: BigInt, 
  isReceiving: boolean,
  timestamp: BigInt
): void {
  let holderId = address.toHex()
  let holder = TokenHolder.load(holderId)
  
  if (holder == null) {
    holder = new TokenHolder(holderId)
    holder.balance = BigInt.fromI32(0)
    holder.transferCount = BigInt.fromI32(0)
    holder.firstTransferTimestamp = timestamp
    holder.lastTransferTimestamp = timestamp
  }
  
  // 更新余额
  if (isReceiving) {
    holder.balance = holder.balance.plus(value)
  } else {
    holder.balance = holder.balance.minus(value)
  }
  
  // 更新转账次数
  holder.transferCount = holder.transferCount.plus(BigInt.fromI32(1))
  holder.lastTransferTimestamp = timestamp
  
  holder.save()
}

function updateStats(from: Address, to: Address, value: BigInt): void {
  let stats = TransferStats.load(STATS_ID)
  
  if (stats == null) {
    stats = new TransferStats(STATS_ID)
    stats.totalTransfers = BigInt.fromI32(0)
    stats.totalVolume = BigInt.fromI32(0)
    stats.uniqueHolders = BigInt.fromI32(0)
  }
  
  stats.totalTransfers = stats.totalTransfers.plus(BigInt.fromI32(1))
  stats.totalVolume = stats.totalVolume.plus(value)
  
  // 计算唯一持有者数量（简化版本）
  // 实际应用中可能需要更复杂的逻辑
  if (from.toHexString() != ZERO_ADDRESS) {
    let holder = TokenHolder.load(from.toHex())
    if (holder != null && holder.balance.equals(BigInt.fromI32(0))) {
      stats.uniqueHolders = stats.uniqueHolders.minus(BigInt.fromI32(1))
    }
  }
  
  if (to.toHexString() != ZERO_ADDRESS) {
    let holder = TokenHolder.load(to.toHex())
    if (holder != null && holder.transferCount.equals(BigInt.fromI32(1))) {
      stats.uniqueHolders = stats.uniqueHolders.plus(BigInt.fromI32(1))
    }
  }
  
  stats.save()
}`;

// package.json
const packageJsonContent = {
  "name": "simple-token-subgraph",
  "version": "1.0.0",
  "description": "Subgraph for SimpleToken on Wanchain Testnet",
  "scripts": {
    "codegen": "graph codegen",
    "build": "graph build",
    "deploy": "graph deploy --node http://localhost:8020/ --ipfs http://localhost:5001 simple-token-transfers",
    "deploy-studio": "graph deploy --studio simple-token-transfers",
    "create-local": "graph create --node http://localhost:8020/ simple-token-transfers",
    "remove-local": "graph remove --node http://localhost:8020/ simple-token-transfers",
    "test": "graph test"
  },
  "dependencies": {
    "@graphprotocol/graph-cli": "^0.56.0",
    "@graphprotocol/graph-ts": "^0.31.0"
  }
};

// networks.json
const networksContent = {
  "wanchain-testnet": {
    "host": "https://gwan-ssl.wandevs.org:46891",
    "chainId": 999
  },
  "wanchain": {
    "host": "https://gwan-ssl.wandevs.org",
    "chainId": 888
  }
};

// README.md
const readmeContent = `# SimpleToken Subgraph for Wanchain Testnet

这是一个追踪 SimpleToken 合约 Transfer 事件的 Subgraph 项目。

## 前置要求

\`\`\`bash
npm install -g @graphprotocol/graph-cli
\`\`\`

## 配置

1. 在 \`subgraph.yaml\` 中修改合约地址和起始区块号
2. 确保 Wanchain Testnet RPC 可访问

## 部署步骤

### 1. 安装依赖
\`\`\`bash
npm install
\`\`\`

### 2. 生成代码
\`\`\`bash
npm run codegen
\`\`\`

### 3. 构建
\`\`\`bash
npm run build
\`\`\`

### 4. 部署到本地 Graph Node
\`\`\`bash
# 首先创建 subgraph
npm run create-local

# 然后部署
npm run deploy
\`\`\`

### 5. 部署到 Subgraph Studio
\`\`\`bash
npm run deploy-studio
\`\`\`

## GraphQL 查询示例

### 查询最近的转账
\`\`\`graphql
{
  transfers(first: 10, orderBy: timestamp, orderDirection: desc) {
    id
    from
    to
    value
    timestamp
    blockNumber
    transactionHash
  }
}
\`\`\`

### 查询特定地址信息
\`\`\`graphql
{
  tokenHolder(id: "0x...") {
    id
    balance
    transferCount
    firstTransferTimestamp
    lastTransferTimestamp
  }
}
\`\`\`

### 查询余额 Top 10
\`\`\`graphql
{
  tokenHolders(
    first: 10, 
    orderBy: balance, 
    orderDirection: desc,
    where: { balance_gt: "0" }
  ) {
    id
    balance
    transferCount
  }
}
\`\`\`

### 查询全局统计
\`\`\`graphql
{
  transferStats(id: "global") {
    totalTransfers
    totalVolume
    uniqueHolders
  }
}
\`\`\`

## 合约地址

- SimpleToken: ${config.contractAddress}
- Network: Wanchain Testnet
- Start Block: ${config.startBlock}

## 网络信息

- RPC: https://gwan-ssl.wandevs.org:46891
- Chain ID: 999
- Explorer: https://testnet.wanscan.org
`;

// 创建所有文件
function createFiles() {
  const files = [
    { path: `${config.projectName}/schema.graphql`, content: schemaContent },
    { path: `${config.projectName}/subgraph.yaml`, content: subgraphYamlContent },
    { path: `${config.projectName}/abis/SimpleToken.json`, content: JSON.stringify(abiContent, null, 2) },
    { path: `${config.projectName}/src/mapping.ts`, content: mappingContent },
    { path: `${config.projectName}/package.json`, content: JSON.stringify(packageJsonContent, null, 2) },
    { path: `${config.projectName}/networks.json`, content: JSON.stringify(networksContent, null, 2) },
    { path: `${config.projectName}/README.md`, content: readmeContent }
  ];

  files.forEach(file => {
    fs.writeFileSync(file.path, file.content);
    console.log(`✅ 创建文件: ${file.path}`);
  });
}

// 主函数
function main() {
  console.log('🚀 开始创建 Wanchain Testnet Subgraph 项目...\n');
  
  createProjectStructure();
  createFiles();
  
  console.log('\n✅ 项目创建完成！\n');
  console.log('📝 后续步骤:');
  console.log(`1. cd ${config.projectName}`);
  console.log('2. 修改 subgraph.yaml 中的合约地址和起始区块号');
  console.log('3. npm install');
  console.log('4. npm run codegen');
  console.log('5. npm run build');
  console.log('6. npm run deploy (或 npm run deploy-studio)\n');
}

// 执行
main();