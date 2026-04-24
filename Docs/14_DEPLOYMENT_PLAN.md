# 14. План развёртывания тестового портала

## Целевой домен: `ubdoz.unilayer.solutions`

> **Контекст:** Это тестовое окружение (dev/staging) для проекта UYA.UZ (ранее ABOD.UZ). Все ресурсы создаются с префиксом `ubdoz-dev-`. Цель — рабочий прототип Фазы 1 с возможностью перехода в prod на финальный домен.

---

## Общая карта этапов

```
Этап 0: Подготовка AWS-аккаунта и инструментов
    ↓
Этап 1: DNS и сертификаты (Route 53, ACM)
    ↓
Этап 2: Сеть и безопасность (VPC, Security Groups)
    ↓
Этап 3: База данных (Aurora PostgreSQL + DynamoDB)
    ↓
Этап 4: Аутентификация (Cognito)
    ↓
Этап 5: Хранилище медиа (S3 + CloudFront)
    ↓
Этап 6: Backend — Lambda-функции и API Gateway
    ↓
Этап 7: Frontend — сборка, деплой, CloudFront
    ↓
Этап 8: Мониторинг и алерты
    ↓
Этап 9: Seed data, smoke tests, запуск
```

---

## Этап 0: Подготовка AWS-аккаунта и инструментов

**Длительность:** 1 день

### 0.1 AWS-аккаунт

Убедиться, что в AWS-аккаунте настроено:

- IAM-пользователь (или роль) для CI/CD с программным доступом
- MFA на root-аккаунте
- Billing alerts ($50/день для dev)
- Выбранный регион: `ap-south-1` (Mumbai) — ближайший к Узбекистану

### 0.2 Локальные инструменты

```bash
# AWS CLI
aws configure --profile ubdoz-dev
# Region: ap-south-1

# AWS CDK
npm install -g aws-cdk
cdk bootstrap aws://ACCOUNT_ID/ap-south-1 --profile ubdoz-dev

# Node.js 20 LTS
nvm install 20
nvm use 20

# Drizzle ORM
npm install drizzle-orm drizzle-kit
```

### 0.3 Репозиторий

```
ubdoz/
├── infra/                  # CDK-стеки (TypeScript)
│   ├── bin/app.ts
│   ├── lib/
│   │   ├── dns-stack.ts
│   │   ├── network-stack.ts
│   │   ├── database-stack.ts
│   │   ├── sessions-stack.ts
│   │   ├── auth-stack.ts
│   │   ├── api-stack.ts
│   │   ├── lambda-stack.ts
│   │   ├── media-stack.ts
│   │   ├── ai-stack.ts
│   │   ├── cdn-stack.ts
│   │   └── monitoring-stack.ts
│   └── package.json
├── backend/
│   ├── lambda/             # Lambda-функции
│   ├── migrations/         # SQL-миграции
│   └── package.json
├── frontend/               # Next.js приложение
│   └── package.json
└── scripts/
    ├── seed/               # Генерация тестовых данных
    └── migrate.sh          # Применение миграций
```

### 0.4 Переменные окружения (`.env.dev`)

```env
AWS_PROFILE=ubdoz-dev
AWS_REGION=ap-south-1
STAGE=dev
DOMAIN=ubdoz.unilayer.solutions
API_DOMAIN=api.ubdoz.unilayer.solutions
```

---

## Этап 1: DNS и сертификаты

**Длительность:** 1–2 дня (включая ожидание валидации DNS)

### 1.1 Route 53: Hosted Zone

Домен `unilayer.solutions` уже управляется где-то (Route 53 или внешний регистратор). Для субдомена `ubdoz.unilayer.solutions` есть два пути:

**Вариант A — делегирование через NS-записи (рекомендуется):**

Создаём отдельную Hosted Zone в Route 53 для `ubdoz.unilayer.solutions`, затем добавляем NS-записи в родительскую зону `unilayer.solutions`.

```typescript
// infra/lib/dns-stack.ts
const hostedZone = new route53.HostedZone(this, 'UbdozZone', {
  zoneName: 'ubdoz.unilayer.solutions',
});

// Вывести NS-записи для добавления в родительскую зону
new cdk.CfnOutput(this, 'NameServers', {
  value: cdk.Fn.join(', ', hostedZone.hostedZoneNameServers!),
});
```

После создания — скопировать 4 NS-записи и добавить их в зону `unilayer.solutions`:

```
ubdoz.unilayer.solutions  NS  ns-1234.awsdns-01.org.
                              ns-5678.awsdns-02.co.uk.
                              ns-9012.awsdns-03.com.
                              ns-3456.awsdns-04.net.
```

**Вариант B — записи напрямую в родительской зоне:**

Если `unilayer.solutions` уже в Route 53 того же аккаунта — можно добавлять A/CNAME записи напрямую без отдельной зоны.

### 1.2 ACM: SSL-сертификаты

Нужны два сертификата:

**Сертификат 1 — для CloudFront (фронтенд):**

Обязательно в регионе `us-east-1` (требование CloudFront).

```typescript
// Регион us-east-1
const frontendCert = new acm.Certificate(this, 'FrontendCert', {
  domainName: 'ubdoz.unilayer.solutions',
  subjectAlternativeNames: ['*.ubdoz.unilayer.solutions'],
  validation: acm.CertificateValidation.fromDns(hostedZone),
});
```

**Сертификат 2 — для API Gateway и RDS:**

В регионе `ap-south-1`.

```typescript
// Регион ap-south-1
const apiCert = new acm.Certificate(this, 'ApiCert', {
  domainName: 'api.ubdoz.unilayer.solutions',
  validation: acm.CertificateValidation.fromDns(hostedZone),
});
```

### 1.3 DNS-записи (добавляются позже, после создания ресурсов)

```
ubdoz.unilayer.solutions           → CloudFront Distribution (фронтенд)
api.ubdoz.unilayer.solutions       → API Gateway Custom Domain
cdn.ubdoz.unilayer.solutions       → CloudFront Distribution (медиа S3)
```

### 1.4 Проверка

```bash
# Дождаться валидации сертификатов (обычно 5–30 мин)
aws acm describe-certificate \
  --certificate-arn ARN \
  --query 'Certificate.Status'
# Ожидаемый ответ: "ISSUED"

# Проверить DNS
dig ubdoz.unilayer.solutions NS
```

---

## Этап 2: Сеть и безопасность (VPC)

**Длительность:** 0.5 дня

Aurora PostgreSQL и Lambda с доступом к Aurora должны работать внутри VPC.

### 2.1 VPC

```typescript
// infra/lib/network-stack.ts
const vpc = new ec2.Vpc(this, 'UbdozVpc', {
  maxAzs: 2,                          // Два AZ для HA Aurora
  natGateways: 1,                     // Для Lambda → интернет (AI API)
  subnetConfiguration: [
    {
      name: 'public',
      subnetType: ec2.SubnetType.PUBLIC,
      cidrMask: 24,
    },
    {
      name: 'private-lambda',
      subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      cidrMask: 24,
    },
    {
      name: 'private-db',
      subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
      cidrMask: 24,
    },
  ],
});
```

### 2.2 Security Groups

```typescript
// Lambda → RDS Proxy
const lambdaSG = new ec2.SecurityGroup(this, 'LambdaSG', {
  vpc,
  description: 'Lambda functions accessing Aurora',
});

// RDS Proxy
const rdsSG = new ec2.SecurityGroup(this, 'RdsSG', {
  vpc,
  description: 'Aurora PostgreSQL + RDS Proxy',
});

rdsSG.addIngressRule(lambdaSG, ec2.Port.tcp(5432), 'Lambda → Aurora');
```

### 2.3 VPC Endpoints (экономия на NAT трафике)

```typescript
// S3 Gateway Endpoint (бесплатный)
vpc.addGatewayEndpoint('S3Endpoint', {
  service: ec2.GatewayVpcEndpointService.S3,
});

// DynamoDB Gateway Endpoint (бесплатный)
vpc.addGatewayEndpoint('DynamoEndpoint', {
  service: ec2.GatewayVpcEndpointService.DYNAMODB,
});

// Secrets Manager Interface Endpoint
vpc.addInterfaceEndpoint('SecretsEndpoint', {
  service: ec2.InterfaceVpcEndpointAwsService.SECRETS_MANAGER,
});
```

### 2.4 Зачем NAT Gateway

Lambda-функции `ai-search` и `ai-chat` вызывают внешние AI API (GLM, Kimi, MiniMax). Для этого Lambda в private subnet нужен выход в интернет через NAT Gateway. Стоимость NAT Gateway — ~$32/мес + трафик. Для dev-окружения 1 NAT в одном AZ достаточно.

---

## Этап 3: База данных

**Длительность:** 1–2 дня

### 3.1 Aurora PostgreSQL Serverless v2

```typescript
// infra/lib/database-stack.ts
const cluster = new rds.DatabaseCluster(this, 'AuroraCluster', {
  engine: rds.DatabaseClusterEngine.auroraPostgres({
    version: rds.AuroraPostgresEngineVersion.VER_16_1,
  }),
  serverlessV2MinCapacity: 0.5,    // Минимум для dev (~$45/мес)
  serverlessV2MaxCapacity: 4,      // Ограничим для dev (prod: 16)
  writer: rds.ClusterInstance.serverlessV2('writer'),
  vpc,
  vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
  securityGroups: [rdsSG],
  defaultDatabaseName: 'ubdoz_dev',
  credentials: rds.Credentials.fromGeneratedSecret('ubdoz_admin', {
    secretName: 'ubdoz-dev-aurora-credentials',
  }),
  parameterGroup: new rds.ParameterGroup(this, 'PG', {
    engine: rds.DatabaseClusterEngine.auroraPostgres({
      version: rds.AuroraPostgresEngineVersion.VER_16_1,
    }),
    parameters: {
      'shared_preload_libraries': 'pg_stat_statements',
    },
  }),
  storageEncrypted: true,
  backup: { retention: cdk.Duration.days(7) },
  removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
});
```

### 3.2 RDS Proxy

```typescript
const proxy = new rds.DatabaseProxy(this, 'RdsProxy', {
  proxyTarget: rds.ProxyTarget.fromCluster(cluster),
  secrets: [cluster.secret!],
  vpc,
  vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
  securityGroups: [rdsSG],
  requireTLS: true,
  iamAuth: true,     // Lambda подключается через IAM, не пароль
  dbProxyName: 'ubdoz-dev-proxy',
});

// Разрешить Lambda подключаться через Proxy
proxy.grantConnect(lambdaRole, 'ubdoz_app');
```

### 3.3 Миграции схемы

После создания кластера — применить SQL-миграции. Для первого запуска нужно подключиться через bastion host или AWS Session Manager.

**Миграция 001_init.sql:**

```sql
-- Расширения
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgvector";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ENUMs
CREATE TYPE listing_status AS ENUM ('draft','moderation','active','sold','archived','rejected');
CREATE TYPE listing_type AS ENUM ('sale','rent');
CREATE TYPE property_type AS ENUM ('apartment','house','villa','commercial','land','newbuild');
-- ... (все ENUMs из ТЗ раздел 3.1)

-- Таблицы
-- users, developers, listings, listing_external_areas, listing_floors,
-- listing_poi, media, favorites, analytics, translation_cache
-- (полная схема — см. 04_TZ.md раздел 3)

-- Индексы
-- (все индексы из ТЗ раздел 3.4.1)

-- Триггеры
-- update_search_vectors() (раздел 3.4.2)
```

**Применение миграций:**

```bash
# Вариант 1: через bastion / Session Manager
psql -h ubdoz-dev-proxy.proxy-xxx.ap-south-1.rds.amazonaws.com \
     -U ubdoz_admin -d ubdoz_dev \
     -f migrations/001_init.sql

# Вариант 2: через Drizzle Kit
npx drizzle-kit push --config=drizzle.dev.config.ts

# Вариант 3: через Lambda-миграцию (одноразовая)
# CDK Custom Resource, которая запускает Lambda с SQL-файлом
```

### 3.4 Bastion Host (временный, для отладки)

```typescript
// Для ручного доступа к Aurora через psql
const bastion = new ec2.BastionHostLinux(this, 'Bastion', {
  vpc,
  subnetSelection: { subnetType: ec2.SubnetType.PUBLIC },
  instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
});
rdsSG.addIngressRule(bastion.connections.securityGroups[0], ec2.Port.tcp(5432));

// Подключение через SSM Session Manager + port forwarding:
// aws ssm start-session --target i-xxxx \
//   --document-name AWS-StartPortForwardingSessionToRemoteHost \
//   --parameters '{"portNumber":["5432"],"localPortNumber":["5432"],
//                  "host":["ubdoz-dev-cluster.cluster-xxx.ap-south-1.rds.amazonaws.com"]}'
```

### 3.5 DynamoDB (AI-сессии)

```typescript
// infra/lib/sessions-stack.ts
const sessionsTable = new dynamodb.Table(this, 'SessionsTable', {
  tableName: 'ubdoz-dev-sessions',
  partitionKey: { name: 'sessionId', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'ttl',
  removalPolicy: cdk.RemovalPolicy.DESTROY,   // OK для dev
});
```

### 3.6 Проверка

```bash
# Статус кластера
aws rds describe-db-clusters \
  --db-cluster-identifier ubdoz-dev-cluster \
  --query 'DBClusters[0].Status'

# Проверить расширения (через bastion)
psql> SELECT * FROM pg_available_extensions
      WHERE name IN ('pgvector', 'postgis', 'uuid-ossp');

# Проверить таблицы
psql> \dt

# DynamoDB
aws dynamodb describe-table --table-name ubdoz-dev-sessions
```

---

## Этап 4: Аутентификация (Cognito)

**Длительность:** 0.5 дня

### 4.1 User Pool

```typescript
// infra/lib/auth-stack.ts
const userPool = new cognito.UserPool(this, 'UserPool', {
  userPoolName: 'ubdoz-dev-users',
  selfSignUpEnabled: true,
  signInAliases: { email: true, phone: true },
  autoVerify: { email: true },
  passwordPolicy: {
    minLength: 8,
    requireLowercase: true,
    requireDigits: true,
    requireSymbols: false,
  },
  accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
  customAttributes: {
    role: new cognito.StringAttribute({ mutable: true }),
  },
  removalPolicy: cdk.RemovalPolicy.DESTROY,
});
```

### 4.2 App Client

```typescript
const webClient = userPool.addClient('WebClient', {
  authFlows: {
    userPassword: true,
    userSrp: true,
  },
  oAuth: {
    flows: { authorizationCodeGrant: true },
    callbackUrls: ['https://ubdoz.unilayer.solutions/callback'],
    logoutUrls: ['https://ubdoz.unilayer.solutions/'],
  },
  accessTokenValidity: cdk.Duration.hours(1),
  refreshTokenValidity: cdk.Duration.days(30),
  generateSecret: false,   // Public client для SPA
});
```

### 4.3 Группы (роли)

```typescript
for (const role of ['buyer', 'agent', 'developer', 'admin']) {
  new cognito.CfnUserPoolGroup(this, `Group-${role}`, {
    userPoolId: userPool.userPoolId,
    groupName: role,
    description: `${role} role`,
  });
}
```

---

## Этап 5: Хранилище медиа (S3 + CloudFront)

**Длительность:** 0.5 дня

### 5.1 S3 Bucket

```typescript
// infra/lib/media-stack.ts
const mediaBucket = new s3.Bucket(this, 'MediaBucket', {
  bucketName: 'ubdoz-dev-media',
  versioned: true,
  encryption: s3.BucketEncryption.S3_MANAGED,
  cors: [{
    allowedOrigins: ['https://ubdoz.unilayer.solutions'],
    allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
    allowedHeaders: ['*'],
    maxAge: 3600,
  }],
  lifecycleRules: [{
    id: 'archive-old-media',
    transitions: [{
      storageClass: s3.StorageClass.GLACIER,
      transitionAfter: cdk.Duration.days(180),
    }],
  }],
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  removalPolicy: cdk.RemovalPolicy.RETAIN,
});
```

### 5.2 CloudFront для медиа

```typescript
const mediaDistribution = new cloudfront.Distribution(this, 'MediaCDN', {
  domainNames: ['cdn.ubdoz.unilayer.solutions'],
  certificate: frontendCert,    // Wildcard *.ubdoz.unilayer.solutions
  defaultBehavior: {
    origin: new origins.S3Origin(mediaBucket),
    viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
  },
});

// DNS-запись
new route53.ARecord(this, 'CdnAlias', {
  zone: hostedZone,
  recordName: 'cdn',
  target: route53.RecordTarget.fromAlias(
    new targets.CloudFrontTarget(mediaDistribution)
  ),
});
```

### 5.3 Lambda: media-process (S3 trigger)

```typescript
// Тригер на загрузку в S3 → генерация thumbnail, конвертация WebP
mediaBucket.addEventNotification(
  s3.EventType.OBJECT_CREATED,
  new s3n.LambdaDestination(mediaProcessLambda),
  { prefix: 'listings/', suffix: '.jpg' }
);
// Аналогично для .jpeg, .png, .webp
```

---

## Этап 6: Backend — Lambda и API Gateway

**Длительность:** 3–5 дней

### 6.1 Secrets Manager

```typescript
// infra/lib/ai-stack.ts
const aiSecrets = new secretsmanager.Secret(this, 'AiKeys', {
  secretName: 'ubdoz-dev-ai-keys',
  secretObjectValue: {
    glm: cdk.SecretValue.unsafePlainText('PLACEHOLDER'),
    kimi: cdk.SecretValue.unsafePlainText('PLACEHOLDER'),
    minimax: cdk.SecretValue.unsafePlainText('PLACEHOLDER'),
    openai: cdk.SecretValue.unsafePlainText('PLACEHOLDER'),
  },
});
// После деплоя обновить реальными ключами через консоль или CLI
```

### 6.2 Lambda Layer (общие зависимости)

```typescript
const commonLayer = new lambda.LayerVersion(this, 'CommonLayer', {
  code: lambda.Code.fromAsset('backend/layers/common'),
  compatibleRuntimes: [lambda.Runtime.NODEJS_20_X],
  description: 'Drizzle ORM, pg, Zod, общие утилиты',
});
```

### 6.3 Lambda-функции (Фаза 1)

Для Фазы 1 нужны следующие функции:

```
Приоритет 1 (CRUD):
  listing-upsert    POST /listings
  listing-get       GET  /listings/{id}
  listings-query    POST /listings/query
  listing-delete    DELETE /listings/{id}

Приоритет 2 (медиа и авторизация):
  media-upload      POST /media/upload
  media-process     (S3 trigger)
  user-auth         POST /auth/*

Приоритет 3 (аналитика):
  analytics-write   POST /analytics/event
  analytics-query   GET  /analytics/*
```

**Шаблон Lambda-функции:**

```typescript
const listingGet = new lambda.Function(this, 'ListingGet', {
  functionName: 'ubdoz-dev-listing-get',
  runtime: lambda.Runtime.NODEJS_20_X,
  handler: 'index.handler',
  code: lambda.Code.fromAsset('backend/lambda/listing-get'),
  layers: [commonLayer],
  vpc,
  vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
  securityGroups: [lambdaSG],
  environment: {
    DATABASE_PROXY_ENDPOINT: proxy.endpoint,
    DATABASE_NAME: 'ubdoz_dev',
    DATABASE_SECRETS_ARN: cluster.secret!.secretArn,
    STAGE: 'dev',
  },
  timeout: cdk.Duration.seconds(15),
  memorySize: 256,
});

// IAM: доступ к RDS Proxy и Secrets Manager
cluster.secret!.grantRead(listingGet);
proxy.grantConnect(listingGet, 'ubdoz_app');
```

### 6.4 API Gateway (REST)

```typescript
// infra/lib/api-stack.ts
const api = new apigateway.RestApi(this, 'UbdozApi', {
  restApiName: 'ubdoz-dev-api',
  domainName: {
    domainName: 'api.ubdoz.unilayer.solutions',
    certificate: apiCert,
  },
  defaultCorsPreflightOptions: {
    allowOrigins: ['https://ubdoz.unilayer.solutions'],
    allowMethods: apigateway.Cors.ALL_METHODS,
    allowHeaders: ['Content-Type', 'Authorization'],
  },
  deployOptions: {
    stageName: 'v1',
    throttlingRateLimit: 100,
    throttlingBurstLimit: 200,
  },
});

// Маршруты
const listings = api.root.addResource('listings');
listings.addMethod('POST', new apigateway.LambdaIntegration(listingUpsert), {
  authorizer: cognitoAuthorizer,
});

const listingById = listings.addResource('{id}');
listingById.addMethod('GET', new apigateway.LambdaIntegration(listingGet));
listingById.addMethod('DELETE', new apigateway.LambdaIntegration(listingDelete), {
  authorizer: cognitoAuthorizer,
});

const search = api.root.addResource('search');
search.addMethod('POST', new apigateway.LambdaIntegration(aiSearch));

// Запись DNS
new route53.ARecord(this, 'ApiAlias', {
  zone: hostedZone,
  recordName: 'api',
  target: route53.RecordTarget.fromAlias(
    new targets.ApiGateway(api)
  ),
});
```

### 6.5 API Gateway (WebSocket) — для AI-чата

```typescript
const wsApi = new apigatewayv2.WebSocketApi(this, 'ChatWsApi', {
  apiName: 'ubdoz-dev-ws-chat',
  connectRouteOptions: {
    integration: new integrations.WebSocketLambdaIntegration('Connect', chatConnectLambda),
  },
  disconnectRouteOptions: {
    integration: new integrations.WebSocketLambdaIntegration('Disconnect', chatDisconnectLambda),
  },
  defaultRouteOptions: {
    integration: new integrations.WebSocketLambdaIntegration('Default', aiChatLambda),
  },
});
// Деплой на этапе Фазы 2, сейчас можно подготовить структуру
```

### 6.6 Cognito Authorizer

```typescript
const cognitoAuthorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'CognitoAuth', {
  cognitoUserPools: [userPool],
  identitySource: 'method.request.header.Authorization',
});
```

---

## Этап 7: Frontend — Next.js + CloudFront

**Длительность:** 3–5 дней (параллельно с Этапом 6)

### 7.1 Инициализация проекта

```bash
npx create-next-app@latest frontend \
  --typescript --tailwind --eslint --app \
  --src-dir --import-alias "@/*"

cd frontend
npm install @aws-amplify/auth
```

### 7.2 Структура фронтенда (Фаза 1)

```
frontend/src/
├── app/
│   ├── layout.tsx              # Root layout, i18n, theme
│   ├── page.tsx                # Главная (AI-поиск)
│   ├── search/
│   │   └── page.tsx            # Результаты поиска
│   ├── listings/
│   │   └── [id]/
│   │       └── page.tsx        # Карточка объекта (SSR)
│   ├── cabinet/
│   │   ├── layout.tsx          # Авторизованный layout
│   │   ├── page.tsx            # Дашборд кабинета
│   │   └── add/
│   │       └── page.tsx        # Wizard добавления (6 шагов)
│   └── auth/
│       ├── login/page.tsx
│       └── register/page.tsx
├── components/
│   ├── ui/                     # Базовые компоненты
│   ├── search/                 # AI-поиск, фильтры
│   ├── listing/                # Карточки, галерея
│   └── wizard/                 # Шаги wizard
├── lib/
│   ├── api.ts                  # API-клиент
│   ├── auth.ts                 # Cognito интеграция
│   └── i18n.ts                 # Интернационализация
└── styles/
    └── globals.css             # Tailwind + дизайн-система
```

### 7.3 Дизайн-система (из 06_USER_FLOWS.md)

```css
/* globals.css — CSS-переменные из pitch deck */
:root {
  --color-primary: #2D4A3E;
  --color-bg: #F0F5F2;
  --color-accent: #4A8C6F;
  --color-text: #1A1A1A;
  --color-text-secondary: #6B7280;
  --color-white: #FFFFFF;
  --color-error: #DC2626;
  --color-success: #16A34A;
}
```

### 7.4 S3 Bucket для фронтенда

```typescript
// infra/lib/cdn-stack.ts
const frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
  bucketName: 'ubdoz-dev-frontend',
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  removalPolicy: cdk.RemovalPolicy.DESTROY,
  autoDeleteObjects: true,
});
```

### 7.5 CloudFront Distribution (фронтенд)

```typescript
const frontendDistribution = new cloudfront.Distribution(this, 'FrontendCDN', {
  domainNames: ['ubdoz.unilayer.solutions'],
  certificate: frontendCertUsEast1,    // Сертификат из us-east-1
  defaultBehavior: {
    origin: new origins.S3Origin(frontendBucket),
    viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
  },
  additionalBehaviors: {
    '/api/*': {
      origin: new origins.HttpOrigin('api.ubdoz.unilayer.solutions'),
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
    },
  },
  defaultRootObject: 'index.html',
  errorResponses: [
    {
      httpStatus: 404,
      responseHttpStatus: 200,
      responsePagePath: '/index.html',    // SPA fallback
    },
  ],
});

// DNS
new route53.ARecord(this, 'FrontendAlias', {
  zone: hostedZone,
  target: route53.RecordTarget.fromAlias(
    new targets.CloudFrontTarget(frontendDistribution)
  ),
});
```

### 7.6 Деплой фронтенда

```bash
# Сборка
cd frontend
npm run build
npx next export    # Статический экспорт (или используем SSR через Lambda@Edge)

# Загрузка в S3
aws s3 sync out/ s3://ubdoz-dev-frontend/ --delete

# Инвалидация кеша CloudFront
aws cloudfront create-invalidation \
  --distribution-id XXXXXX \
  --paths "/*"
```

**Альтернатива для SSR:** Если нужен полноценный SSR (для SEO карточек объектов), использовать Lambda@Edge или переехать на AWS Amplify Hosting / Vercel.

---

## Этап 8: Мониторинг и алерты

**Длительность:** 0.5 дня

### 8.1 CloudWatch Dashboard

```typescript
// infra/lib/monitoring-stack.ts
const dashboard = new cloudwatch.Dashboard(this, 'UbdozDashboard', {
  dashboardName: 'ubdoz-dev-overview',
});

dashboard.addWidgets(
  // API Gateway
  new cloudwatch.GraphWidget({
    title: 'API Latency',
    left: [api.metricLatency({ statistic: 'p95' })],
  }),
  new cloudwatch.GraphWidget({
    title: 'API Errors',
    left: [api.metricServerError(), api.metricClientError()],
  }),

  // Aurora
  new cloudwatch.GraphWidget({
    title: 'Aurora ACU',
    left: [cluster.metricACUUtilization()],
  }),

  // Lambda
  new cloudwatch.GraphWidget({
    title: 'Lambda Duration (p95)',
    left: [listingGet.metricDuration({ statistic: 'p95' })],
  }),
);
```

### 8.2 Алерты (ключевые для dev)

```typescript
const alarmTopic = new sns.Topic(this, 'AlarmTopic', {
  topicName: 'ubdoz-dev-alarms',
});
alarmTopic.addSubscription(new subs.EmailSubscription('dev@unilayer.solutions'));

// 5xx > 5%
api.metricServerError()
  .createAlarm(this, 'HighErrorRate', {
    threshold: 5,
    evaluationPeriods: 3,
    comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
  })
  .addAlarmAction(new actions.SnsAction(alarmTopic));
```

---

## Этап 9: Seed Data, Smoke Tests, Запуск

**Длительность:** 1–2 дня

### 9.1 Seed Data

По спецификации из 09_TESTING.md:

```
500 листингов (разные типы, районы, цены)
50 пользователей-покупателей
20 агентов
5 застройщиков
2,000 медиа-записей (placeholder)
1,500 POI
```

```bash
node scripts/seed/generate.js --env dev --count 500
# Генерирует SQL INSERT-ы, загружает через RDS Proxy
# Загружает placeholder-фото в S3
```

### 9.2 Smoke Tests

```bash
# API health
curl https://api.ubdoz.unilayer.solutions/v1/health

# Получить листинг
curl https://api.ubdoz.unilayer.solutions/v1/listings/SAMPLE_UUID

# Поиск
curl -X POST https://api.ubdoz.unilayer.solutions/v1/listings/query \
  -H "Content-Type: application/json" \
  -d '{"filters":{"location.citySlug":"tashkent"},"limit":5}'

# Фронтенд
curl -I https://ubdoz.unilayer.solutions
# Ожидаем: 200 OK, content-type: text/html

# SSL
echo | openssl s_client -servername ubdoz.unilayer.solutions -connect ubdoz.unilayer.solutions:443 2>/dev/null | head -5
```

### 9.3 Чеклист готовности

```
[ ] DNS резолвится: ubdoz.unilayer.solutions → CloudFront
[ ] DNS резолвится: api.ubdoz.unilayer.solutions → API Gateway
[ ] DNS резолвится: cdn.ubdoz.unilayer.solutions → CloudFront (медиа)
[ ] SSL-сертификаты: ISSUED, без ошибок
[ ] Aurora: статус available, расширения установлены
[ ] Миграции: все таблицы, индексы, триггеры созданы
[ ] RDS Proxy: active, Lambda может подключаться
[ ] DynamoDB: таблица sessions создана, TTL включён
[ ] Cognito: User Pool создан, тестовый пользователь логинится
[ ] S3: медиа-бакет создан, CORS настроен
[ ] Lambda: все функции Фазы 1 развёрнуты, нет ошибок
[ ] API Gateway: маршруты работают, Cognito авторизация проверена
[ ] CloudFront: фронтенд отдаётся, SPA routing работает
[ ] Seed data: 500 листингов загружено, фото доступны через CDN
[ ] Мониторинг: дашборд показывает метрики
```

---

## Оценка стоимости dev-окружения

| Ресурс | Оценка/мес | Примечание |
|--------|-----------|------------|
| Aurora Serverless v2 (0.5 ACU idle) | ~$45 | Минимум при простое |
| RDS Proxy | ~$15 | Фиксированная |
| NAT Gateway | ~$32 + трафик | 1 AZ |
| DynamoDB (on-demand) | ~$1 | Минимальная нагрузка |
| S3 (медиа + фронтенд) | ~$5 | Seed data |
| CloudFront (2 distributions) | ~$5 | Минимальный трафик |
| Lambda | ~$1 | Dev нагрузка |
| Cognito | $0 | Бесплатный tier |
| Secrets Manager | ~$2 | 4 секрета |
| Route 53 | ~$1 | 1 hosted zone |
| ACM | $0 | Бесплатные сертификаты |
| **Итого** | **~$107/мес** | |

> **Совет:** NAT Gateway — самая дорогая статья для dev. Альтернатива — Lambda без VPC для функций, которые не обращаются к Aurora (но тогда потребуется публичный endpoint для RDS, что менее безопасно). Для прод-среды NAT обязателен.

---

## Порядок деплоя CDK-стеков

```bash
# 1. DNS и сертификаты
cdk deploy UbdozDnsStack

# 2. Сеть
cdk deploy UbdozNetworkStack

# 3. База данных
cdk deploy UbdozDatabaseStack
cdk deploy UbdozSessionsStack

# 4. Применить миграции (вручную или через Custom Resource)
./scripts/migrate.sh dev

# 5. Аутентификация
cdk deploy UbdozAuthStack

# 6. Секреты AI
cdk deploy UbdozAiStack

# 7. Медиа
cdk deploy UbdozMediaStack

# 8. Lambda + API
cdk deploy UbdozLambdaStack
cdk deploy UbdozApiStack

# 9. Фронтенд CDN
cdk deploy UbdozCdnStack

# 10. Мониторинг
cdk deploy UbdozMonitoringStack

# Или всё разом (CDK разрешит зависимости):
cdk deploy --all
```

---

## Следующие шаги после запуска dev

1. **CI/CD pipeline** — GitHub Actions для автодеплоя при push в ветку `dev`
2. **Фаза 2: AI Search** — интеграция GLM, fallback-цепочка, embeddings pipeline
3. **Staging-окружение** — на `staging.ubdoz.unilayer.solutions` (клон конфигурации с анонимизированными данными)
4. **Переезд на prod-домен** — перенастройка DNS на финальный домен `uya.uz`

---
*Документ: План развёртывания тестового портала | Версия: 1.0 | Апрель 2026*
*Основан на: ТЗ v2.0, 08_DEVOPS.md, 09_TESTING.md*
