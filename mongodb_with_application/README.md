## MongoDB Task Manager on Kubernetes

This project provides a simple Node.js + Express + MongoDB CRUD application with a clean Bootstrap UI and Kubernetes manifests that follow the flow shown in your diagram:

Browser → `mongo-express-external-svc` (LoadBalancer Service) → `mongo-express-app` Pod → `mongo-internal-svc` (ClusterIP Service) → `mongo` Pod.

### 1. Build and push Docker image

```bash
cd mongodb_with_application

# Build image
docker build -t your-dockerhub-username/mongodb-k8s-app:latest .

# Push image (login to Docker Hub first)
docker push your-dockerhub-username/mongodb-k8s-app:latest
```

Update the image name in `k8s/app-deployment.yaml` if you use a different registry or tag.

### 2. Deploy to Kubernetes

```bash
kubectl apply -f k8s/mongo-secret.yaml
kubectl apply -f k8s/mongo-deployment.yaml
kubectl apply -f k8s/app-config.yaml
kubectl apply -f k8s/app-deployment.yaml
```

Check resources:

```bash
kubectl get pods
kubectl get svc
```

On a cloud cluster, the `mongo-express-external-svc` will get an external IP. Open that IP in your browser to access the UI.  
On a local cluster (like minikube), you can use:

```bash
minikube service mongo-express-external-svc
```

### 3. Environment details

The application uses these environment variables (wired via `ConfigMap` and `Secret`):

- `MONGO_HOST`: `mongo-internal-svc`
- `MONGO_PORT`: `27017`
- `MONGO_DB`: `k8s_app`
- `MONGO_USER` / `MONGO_PASSWORD`: from `mongo-secret`
- `PORT`: `8080`

You can adjust these values in `k8s/app-config.yaml` and `k8s/mongo-secret.yaml` as needed.


