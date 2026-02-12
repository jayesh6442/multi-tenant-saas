# AWS Docker Deployment

This repo now includes production images:

- `Dockerfile.api`
- `Dockerfile.web`
- `docker-compose.prod.yml`

## 1. Prerequisites

- AWS account + IAM user with ECR/ECS permissions
- Docker with BuildKit
- AWS CLI configured (`aws configure`)
- Domain + TLS termination strategy (ALB or reverse proxy)

## 2. Local production smoke test

From repo root:

```bash
cp .env.example .env
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d db
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml run --rm seed
docker compose -f docker-compose.prod.yml up -d api web
```

Verify:

- Web: `http://localhost:3000`
- API health: `http://localhost:3001/health`

## 3. Push images to ECR

Set:

```bash
export AWS_REGION=us-east-1
export AWS_ACCOUNT_ID=<your-account-id>
export API_REPO=api-ga-api
export WEB_REPO=api-ga-web
export TAG=latest
```

Create repositories (one time):

```bash
aws ecr create-repository --repository-name $API_REPO --region $AWS_REGION
aws ecr create-repository --repository-name $WEB_REPO --region $AWS_REGION
```

Login and push:

```bash
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

docker build -f Dockerfile.api -t $API_REPO:$TAG .
docker build -f Dockerfile.web -t $WEB_REPO:$TAG .

docker tag $API_REPO:$TAG $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$API_REPO:$TAG
docker tag $WEB_REPO:$TAG $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$WEB_REPO:$TAG

docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$API_REPO:$TAG
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$WEB_REPO:$TAG
```

## 4. Run on AWS

Recommended production topology:

1. ECS/Fargate service for `web`
2. ECS/Fargate service for `api`
3. RDS PostgreSQL (instead of containerized DB)
4. ALB in front of both services
5. Secrets in AWS Secrets Manager / SSM Parameter Store

Required runtime env for `api`:

- `DATABASE_URL`
- `JWT_SECRET`
- `FRONTEND_URL`
- `APP_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`

Required build-time env for `web`:

- `NEXT_PUBLIC_API_URL` (public API base URL reachable by browser)

## 5. Migrations in AWS

Run migrations once per deployment before scaling API:

```bash
node_modules/.bin/prisma migrate deploy --config packages/database/prisma.config.ts
```

In ECS, run this as a one-off task using the API image.
