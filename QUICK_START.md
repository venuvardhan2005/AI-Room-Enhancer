# 🚀 Room AI - Quick Start Guide

## ⚡ How to Run the Project

You need to start **two servers** for the application to work correctly: the Django backend and the React (Vite) frontend.

### 1. Start the Django Backend
Open a terminal and run:
```bash
# Navigate to the project root
cd "d:\room design django project (2)\room design django project"

# Install Python dependencies
pip install -r requirements.txt

# Run database migrations
python manage.py migrate

# Start the Django server
python manage.py runserver
```
*The backend will be available at `http://127.0.0.1:8000/`.*

### 2. Start the React Frontend
Open **another** terminal and run:
```bash
# Navigate to the frontend directory
cd "d:\room design django project (2)\room design django project\frontend"

# Install Node dependencies
npm install

# Start the Vite development server
npm run dev
```
*The frontend will be available at `http://localhost:3000/`.*

---

## 🎨 What's New in the Redesign

### Futuristic Dark Mode
- **Hero Section**: Animated scanning effect over room renders.
- **Arc Gallery**: Curved showcase of interior design styles.
- **Bento Layout**: Modern, modular components for stats and features.

### Advanced AI Integration
- **Vision Core**: High-precision depth mapping.
- **Style Synthesis**: Context-aware interior transformations.
- **Neural Rendering**: Physically accurate lighting and shadows.

---

## 🔧 Troubleshooting

### Import Errors (Fixed)
If you see `Failed to resolve import "lucide-react"`, ensure you are on the latest version of the code. We now use a internal `Icons.jsx` to avoid external dependency issues.

### API 500 Errors (Fixed)
We have improved CSRF handling and error logging. If you encounter issues, check the Django terminal for detailed tracebacks.

### Port Conflicts
- Default Frontend Port: `3000` (or `5173`)
- Default Backend Port: `8000`

---

## 🚀 Pro-Tip
Use `npm run build` in the `frontend` directory if you want to generate a production-ready bundle. For development, `npm run dev` provides the best experience with Hot Module Replacement (HMR).
