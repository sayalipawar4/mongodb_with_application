# Kubernetes Architecture Documentation

## 📁 Folder Structure

```
k8s/
├── mongo-secret.yaml          # Secret for MongoDB credentials
├── mongo-deployment.yaml      # MongoDB Deployment + Service + PVC
├── app-config.yaml            # ConfigMap for app configuration
└── app-deployment.yaml        # Application Deployment + Service
```

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         KUBERNETES CLUSTER                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    BROWSER (User)                        │   │
│  └───────────────────────┬──────────────────────────────────┘   │
│                          │                                        │
│                          │ HTTP Request                          │
│                          ▼                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Service: mongo-express-external-svc                     │   │
│  │  Type: LoadBalancer                                      │   │
│  │  Port: 80 → targetPort: 8080                             │   │
│  └───────────────────────┬──────────────────────────────────┘   │
│                          │                                        │
│                          │ Routes to Pod                         │
│                          ▼                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Deployment: mongo-express-app                            │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │ Pod: mongo-express-app-xxx                         │  │   │
│  │  │ Container: mongo-k8s-app:latest                    │  │   │
│  │  │ Port: 8080                                         │  │   │
│  │  │                                                    │  │   │
│  │  │ Environment Variables:                             │  │   │
│  │  │  - MONGO_HOST (from ConfigMap: app-config)        │  │   │
│  │  │  - MONGO_PORT (from ConfigMap: app-config)        │  │   │
│  │  │  - MONGO_DB (from ConfigMap: app-config)          │  │   │
│  │  │  - MONGO_USER (from Secret: mongo-secret)         │  │   │
│  │  │  - MONGO_PASSWORD (from Secret: mongo-secret)     │  │   │
│  │  └────────────────────────────────────────────────────┘  │   │
│  └───────────────────────┬──────────────────────────────────┘   │
│                          │                                        │
│                          │ MongoDB Connection                    │
│                          │ mongodb://root:example@              │
│                          │ mongo-internal-svc:27017/k8s_app     │
│                          ▼                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Service: mongo-internal-svc                             │   │
│  │  Type: ClusterIP (Internal Only)                         │   │
│  │  Port: 27017 → targetPort: 27017                        │   │
│  └───────────────────────┬──────────────────────────────────┘   │
│                          │                                        │
│                          │ Routes to Pod                         │
│                          ▼                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Deployment: mongo                                        │   │
│  │  ┌────────────────────────────────────────────────────┐  │   │
│  │  │ Pod: mongo-xxx                                      │  │   │
│  │  │ Container: mongo:latest                             │  │   │
│  │  │ Port: 27017                                         │  │   │
│  │  │                                                    │  │   │
│  │  │ Environment Variables:                             │  │   │
│  │  │  - MONGO_INITDB_ROOT_USERNAME (from Secret)       │  │   │
│  │  │  - MONGO_INITDB_ROOT_PASSWORD (from Secret)       │  │   │
│  │  │                                                    │  │   │
│  │  │ Volume Mount:                                      │  │   │
│  │  │  - /data/db → PersistentVolumeClaim: mongo-pvc    │  │   │
│  │  └────────────────────────────────────────────────────┘  │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  PersistentVolumeClaim: mongo-pvc                         │   │
│  │  Storage: 1Gi, AccessMode: ReadWriteOnce                 │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📋 Component Details

### 1. **mongo-secret.yaml**
**Purpose**: Stores sensitive MongoDB credentials

**Components**:
- `kind: Secret`
- `name: mongo-secret`
- `type: Opaque`

**Data**:
- `MONGO_INITDB_ROOT_USERNAME: root`
- `MONGO_INITDB_ROOT_PASSWORD: example`

**Used By**:
- MongoDB Deployment (for authentication)
- Application Deployment (to connect to MongoDB)

---

### 2. **mongo-deployment.yaml**
**Purpose**: Deploys MongoDB database with persistent storage

**Components**:

#### a) PersistentVolumeClaim
- `name: mongo-pvc`
- `storage: 1Gi`
- `accessModes: ReadWriteOnce`
- Stores MongoDB data persistently

#### b) Deployment
- `name: mongo`
- `replicas: 1`
- `image: mongo:latest`
- `containerPort: 27017`

**Environment Variables** (from Secret):
- `MONGO_INITDB_ROOT_USERNAME`
- `MONGO_INITDB_ROOT_PASSWORD`

**Volume Mounts**:
- `/data/db` → `mongo-pvc`

**Health Checks**:
- Readiness Probe: `mongosh --eval "db.adminCommand('ping')"`
- Liveness Probe: `mongosh --eval "db.adminCommand('ping')"`

**Resources**:
- Requests: `memory: 256Mi`, `cpu: 200m`
- Limits: `memory: 512Mi`, `cpu: 1000m`

#### c) Service
- `name: mongo-internal-svc`
- `type: ClusterIP` (internal only, not accessible from outside)
- `port: 27017`
- `selector: app: mongo`

---

### 3. **app-config.yaml**
**Purpose**: Stores non-sensitive application configuration

**Components**:
- `kind: ConfigMap`
- `name: app-config`

**Data**:
- `MONGO_HOST: mongo-internal-svc` (Service DNS name)
- `MONGO_PORT: "27017"`
- `MONGO_DB: k8s_app`

**Used By**:
- Application Deployment (environment variables)

---

### 4. **app-deployment.yaml**
**Purpose**: Deploys the Node.js Express application

**Components**:

#### a) Deployment
- `name: mongo-express-app`
- `replicas: 1`
- `image: mongo-k8s-app:latest`
- `containerPort: 8080`

**Environment Variables**:

From ConfigMap (`app-config`):
- `MONGO_HOST`
- `MONGO_PORT`
- `MONGO_DB`

From Secret (`mongo-secret`):
- `MONGO_USER`
- `MONGO_PASSWORD`

Direct Values:
- `NODE_ENV: production`
- `PORT: 8080`

**Health Checks**:
- Readiness Probe: `GET /healthz` on port 8080
- Liveness Probe: `GET /healthz` on port 8080

**Resources**:
- Requests: `memory: 128Mi`, `cpu: 100m`
- Limits: `memory: 256Mi`, `cpu: 500m`

#### b) Service
- `name: mongo-express-external-svc`
- `type: LoadBalancer` (accessible from outside cluster)
- `port: 80` → `targetPort: 8080`
- `selector: app: mongo-express-app`

---

## 🔄 Data Flow

### Request Flow:
1. **Browser** → HTTP Request → `mongo-express-external-svc:80`
2. **Service** → Routes to → `mongo-express-app` Pod (port 8080)
3. **Application** → Connects to → `mongo-internal-svc:27017`
4. **MongoDB Service** → Routes to → `mongo` Pod (port 27017)
5. **MongoDB** → Reads/Writes → PersistentVolume (`mongo-pvc`)

### Connection String:
```
mongodb://root:example@mongo-internal-svc:27017/k8s_app?authSource=admin
```

---

## 🔐 Security & Configuration

### Secrets Management:
- ✅ Credentials stored in `Secret` (base64 encoded)
- ✅ Never hardcoded in Deployment files
- ✅ Referenced via `secretKeyRef`

### Configuration Management:
- ✅ Non-sensitive config in `ConfigMap`
- ✅ Easy to update without rebuilding images
- ✅ Environment-specific values separated

### Network Security:
- ✅ MongoDB Service is `ClusterIP` (internal only)
- ✅ Application Service is `LoadBalancer` (external access)
- ✅ MongoDB not directly exposed to internet

---

## 📊 Resource Summary

| Component | Type | Replicas | CPU Request | CPU Limit | Memory Request | Memory Limit |
|-----------|------|----------|-------------|-----------|----------------|--------------|
| MongoDB | Deployment | 1 | 200m | 1000m | 256Mi | 512Mi |
| Application | Deployment | 1 | 100m | 500m | 128Mi | 256Mi |
| MongoDB Storage | PVC | - | - | - | - | 1Gi |

---

## 🚀 Deployment Order

**Recommended deployment sequence**:

1. **Secret** (credentials):
   ```bash
   kubectl apply -f k8s/mongo-secret.yaml
   ```

2. **MongoDB** (database):
   ```bash
   kubectl apply -f k8s/mongo-deployment.yaml
   ```

3. **ConfigMap** (app config):
   ```bash
   kubectl apply -f k8s/app-config.yaml
   ```

4. **Application** (app):
   ```bash
   kubectl apply -f k8s/app-deployment.yaml
   ```

**Or deploy all at once**:
```bash
kubectl apply -f k8s/
```

---

## 🔍 Verification Commands

```bash
# Check all resources
kubectl get all -l app=mongo-express-app
kubectl get all -l app=mongo

# Check Secrets and ConfigMaps
kubectl get secrets
kubectl get configmaps

# Check Services and Endpoints
kubectl get svc
kubectl get endpoints

# Check Pods and Logs
kubectl get pods
kubectl logs -l app=mongo-express-app
kubectl logs -l app=mongo

# Check PersistentVolumes
kubectl get pvc
kubectl get pv
```

---

## 📝 Notes

- **MongoDB Service Name**: `mongo-internal-svc` is used as DNS name within cluster
- **Application Port**: App runs on 8080 internally, exposed as 80 externally
- **Persistent Storage**: MongoDB data persists even if pod restarts
- **Health Checks**: Both deployments have readiness and liveness probes
- **Resource Limits**: Set to prevent resource exhaustion

