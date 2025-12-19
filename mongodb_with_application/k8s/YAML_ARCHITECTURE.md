# Kubernetes YAML Files Architecture

## 📁 File Structure & Relationships

```
k8s/
│
├── 🔐 mongo-secret.yaml
│   └── Secret: mongo-secret
│       ├── MONGO_INITDB_ROOT_USERNAME
│       └── MONGO_INITDB_ROOT_PASSWORD
│           │
│           ├───┐
│           │   │ Referenced by
│           │   │
│           ▼   ▼
│   ┌─────────────────────────────────────┐
│   │ mongo-deployment.yaml                │
│   │ ├── PersistentVolumeClaim: mongo-pvc │
│   │ ├── Deployment: mongo                │
│   │ │   └── Uses Secret for credentials │
│   │ └── Service: mongo-internal-svc     │
│   │     └── ClusterIP (Internal)        │
│   └─────────────────────────────────────┘
│
├── 📋 app-config.yaml
│   └── ConfigMap: app-config
│       ├── MONGO_HOST: mongo-internal-svc
│       ├── MONGO_PORT: "27017"
│       └── MONGO_DB: k8s_app
│           │
│           ├───┐
│           │   │ Referenced by
│           │   │
│           ▼   ▼
│   ┌─────────────────────────────────────┐
│   │ app-deployment.yaml                 │
│   │ ├── Deployment: mongo-express-app   │
│   │ │   ├── Uses ConfigMap for config   │
│   │ │   └── Uses Secret for credentials │
│   │ └── Service: mongo-express-external-svc
│   │     └── LoadBalancer (External)     │
│   └─────────────────────────────────────┘
│
└── 📄 deploy.sh (optional deployment script)
```

---

## 🔗 Dependency Graph

```
┌─────────────────────────────────────────────────────────────┐
│                    DEPLOYMENT DEPENDENCIES                   │
└─────────────────────────────────────────────────────────────┘

mongo-secret.yaml
    │
    ├───► mongo-deployment.yaml (uses Secret)
    │         │
    │         ├───► Creates: mongo Pod
    │         ├───► Creates: mongo-internal-svc Service
    │         └───► Creates: mongo-pvc PersistentVolumeClaim
    │
    └───► app-deployment.yaml (uses Secret)
              │
              ├───► Uses: app-config.yaml (ConfigMap)
              │         │
              │         └───► MONGO_HOST points to mongo-internal-svc
              │
              ├───► Creates: mongo-express-app Pod
              └───► Creates: mongo-express-external-svc Service
```

---

## 📊 Component Breakdown

### 1️⃣ mongo-secret.yaml
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: mongo-secret
type: Opaque
stringData:
  MONGO_INITDB_ROOT_USERNAME: root
  MONGO_INITDB_ROOT_PASSWORD: example
```

**Dependencies**: None (base component)

**Used By**:
- `mongo-deployment.yaml` → MongoDB container env vars
- `app-deployment.yaml` → Application MongoDB connection credentials

---

### 2️⃣ mongo-deployment.yaml
```yaml
# Contains 3 resources:
1. PersistentVolumeClaim (mongo-pvc)
2. Deployment (mongo)
3. Service (mongo-internal-svc)
```

**Dependencies**:
- ✅ `mongo-secret.yaml` (for credentials)

**Creates**:
- 📦 PersistentVolumeClaim: `mongo-pvc` (1Gi storage)
- 🚀 Deployment: `mongo` (1 replica)
- 🌐 Service: `mongo-internal-svc` (ClusterIP, port 27017)

**Labels**: `app: mongo`

---

### 3️⃣ app-config.yaml
```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  MONGO_HOST: mongo-internal-svc    # Points to MongoDB Service
  MONGO_PORT: "27017"
  MONGO_DB: k8s_app
```

**Dependencies**: None (but references `mongo-internal-svc` Service name)

**Used By**:
- `app-deployment.yaml` → Application environment variables

**Note**: `MONGO_HOST` must match the MongoDB Service name

---

### 4️⃣ app-deployment.yaml
```yaml
# Contains 2 resources:
1. Deployment (mongo-express-app)
2. Service (mongo-express-external-svc)
```

**Dependencies**:
- ✅ `mongo-secret.yaml` (for MongoDB credentials)
- ✅ `app-config.yaml` (for MongoDB connection config)
- ✅ `mongo-deployment.yaml` (MongoDB Service must exist)

**Creates**:
- 🚀 Deployment: `mongo-express-app` (1 replica)
- 🌐 Service: `mongo-express-external-svc` (LoadBalancer, port 80→8080)

**Labels**: `app: mongo-express-app`

---

## 🔄 Connection Flow

```
┌─────────────┐
│   Browser   │
└──────┬──────┘
       │ HTTP:80
       ▼
┌──────────────────────────────────────┐
│ mongo-express-external-svc           │
│ (LoadBalancer Service)                │
└──────┬───────────────────────────────┘
       │ Routes to Pod
       ▼
┌──────────────────────────────────────┐
│ mongo-express-app Pod                │
│ Container: mongo-k8s-app:latest      │
│ Port: 8080                            │
│                                       │
│ Env Vars:                             │
│  MONGO_HOST=mongo-internal-svc       │ ← From ConfigMap
│  MONGO_PORT=27017                    │ ← From ConfigMap
│  MONGO_DB=k8s_app                    │ ← From ConfigMap
│  MONGO_USER=root                      │ ← From Secret
│  MONGO_PASSWORD=example               │ ← From Secret
└──────┬───────────────────────────────┘
       │ MongoDB Connection
       │ mongodb://root:example@
       │ mongo-internal-svc:27017/k8s_app
       ▼
┌──────────────────────────────────────┐
│ mongo-internal-svc                   │
│ (ClusterIP Service)                  │
└──────┬───────────────────────────────┘
       │ Routes to Pod
       ▼
┌──────────────────────────────────────┐
│ mongo Pod                            │
│ Container: mongo:latest              │
│ Port: 27017                          │
│                                       │
│ Env Vars:                             │
│  MONGO_INITDB_ROOT_USERNAME=root     │ ← From Secret
│  MONGO_INITDB_ROOT_PASSWORD=example  │ ← From Secret
│                                       │
│ Volume:                               │
│  /data/db → mongo-pvc (1Gi)          │
└──────────────────────────────────────┘
```

---

## 📋 YAML File Summary Table

| File | Resources | Dependencies | Creates |
|------|-----------|--------------|---------|
| `mongo-secret.yaml` | 1 Secret | None | `mongo-secret` |
| `mongo-deployment.yaml` | 1 PVC<br>1 Deployment<br>1 Service | `mongo-secret` | `mongo-pvc`<br>`mongo` Deployment<br>`mongo-internal-svc` Service |
| `app-config.yaml` | 1 ConfigMap | None* | `app-config` |
| `app-deployment.yaml` | 1 Deployment<br>1 Service | `mongo-secret`<br>`app-config`<br>`mongo-internal-svc`** | `mongo-express-app` Deployment<br>`mongo-express-external-svc` Service |

*`app-config.yaml` references `mongo-internal-svc` by name but doesn't require it as a dependency  
**`mongo-internal-svc` must exist (created by `mongo-deployment.yaml`)

---

## 🎯 Key Relationships

### Secret → Deployments
- `mongo-secret` is referenced by:
  - MongoDB Deployment (for root user setup)
  - Application Deployment (for MongoDB connection)

### ConfigMap → Application
- `app-config` is referenced by:
  - Application Deployment (for MongoDB connection settings)

### Service → Service
- `mongo-internal-svc` (ClusterIP) is referenced by:
  - `app-config` ConfigMap (`MONGO_HOST` value)
  - Application connects to this service name via DNS

### PersistentVolumeClaim → Deployment
- `mongo-pvc` is mounted by:
  - MongoDB Pod (`/data/db`)

---

## ✅ Deployment Checklist

- [ ] `mongo-secret.yaml` applied (credentials)
- [ ] `mongo-deployment.yaml` applied (database + service)
- [ ] Wait for MongoDB pod to be `Ready`
- [ ] `app-config.yaml` applied (configuration)
- [ ] `app-deployment.yaml` applied (application + service)
- [ ] Verify both pods are running: `kubectl get pods`
- [ ] Verify services have endpoints: `kubectl get endpoints`
- [ ] Test application: `minikube service mongo-express-external-svc`

---

## 🔍 Quick Reference

**Get all resources**:
```bash
kubectl get all,secret,configmap,pvc -l app=mongo-express-app
kubectl get all,secret,configmap,pvc -l app=mongo
```

**View relationships**:
```bash
# See what uses the Secret
kubectl get deployments,statefulsets -o json | grep -A 5 mongo-secret

# See what uses the ConfigMap
kubectl get deployments -o json | grep -A 5 app-config

# See Service endpoints
kubectl get endpoints mongo-internal-svc
kubectl get endpoints mongo-express-external-svc
```

