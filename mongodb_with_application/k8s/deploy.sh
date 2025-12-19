#!/bin/bash

# Kubernetes Deployment Script for MongoDB Task Manager
# Usage: ./deploy.sh [minikube|kind|cluster]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(dirname "$SCRIPT_DIR")"
IMAGE_NAME="mongo-k8s-app"
IMAGE_TAG="latest"

echo "🚀 MongoDB Task Manager - Kubernetes Deployment"
echo "================================================"

# Detect cluster type
CLUSTER_TYPE="${1:-auto}"

if [ "$CLUSTER_TYPE" = "auto" ]; then
    if command -v minikube &> /dev/null && minikube status &> /dev/null; then
        CLUSTER_TYPE="minikube"
    elif command -v kind &> /dev/null && kind get clusters &> /dev/null; then
        CLUSTER_TYPE="kind"
    else
        CLUSTER_TYPE="cluster"
    fi
fi

echo "📦 Cluster type: $CLUSTER_TYPE"

# Build Docker image
echo ""
echo "🔨 Building Docker image..."
cd "$APP_DIR"

if [ "$CLUSTER_TYPE" = "minikube" ]; then
    echo "   Using Minikube's Docker daemon..."
    eval $(minikube docker-env)
    docker build -t ${IMAGE_NAME}:${IMAGE_TAG} .
elif [ "$CLUSTER_TYPE" = "kind" ]; then
    echo "   Building and loading into Kind..."
    docker build -t ${IMAGE_NAME}:${IMAGE_TAG} .
    kind load docker-image ${IMAGE_NAME}:${IMAGE_TAG}
else
    echo "   Building image (ensure it's pushed to your registry)..."
    docker build -t ${IMAGE_NAME}:${IMAGE_TAG} .
    echo "   ⚠️  Don't forget to push the image to your container registry!"
fi

# Apply Kubernetes manifests
echo ""
echo "📋 Applying Kubernetes manifests..."
cd "$SCRIPT_DIR"

echo "   Applying secrets..."
kubectl apply -f mongo-secret.yaml

echo "   Applying configmap..."
kubectl apply -f app-config.yaml

echo "   Deploying MongoDB..."
kubectl apply -f mongo-deployment.yaml

echo "   Waiting for MongoDB to be ready..."
kubectl wait --for=condition=available --timeout=120s deployment/mongo

echo "   Deploying application..."
kubectl apply -f app-deployment.yaml

echo "   Waiting for application to be ready..."
kubectl wait --for=condition=available --timeout=120s deployment/mongo-express-app

# Get access URL
echo ""
echo "✅ Deployment complete!"
echo ""

if [ "$CLUSTER_TYPE" = "minikube" ]; then
    echo "🌐 Access your application:"
    echo "   Run: minikube service mongo-express-external-svc --url"
    echo ""
    echo "   Or use: minikube tunnel (in another terminal)"
    echo "   Then access: http://localhost:80"
else
    echo "🌐 Access your application:"
    kubectl get svc mongo-express-external-svc
    echo ""
    echo "   For LoadBalancer: Use the EXTERNAL-IP shown above"
    echo "   For port-forward: kubectl port-forward svc/mongo-express-external-svc 8080:80"
    echo "   Then access: http://localhost:8080"
fi

echo ""
echo "📊 Check status with:"
echo "   kubectl get pods"
echo "   kubectl get svc"
echo "   kubectl logs -f deployment/mongo-express-app"

