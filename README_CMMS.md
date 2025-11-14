# CMMS (Computerized Maintenance Management System) - Final Implementation

## 🎯 Project Overview

A full-stack web application for managing maintenance operations in a manufacturing environment. The system implements a role-based workflow where supervisors create maintenance schedules and review work completed by operators.

**Tech Stack:**

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS
- **Backend**: Flask, MongoEngine, Flask-JWT-Extended
- **Database**: MongoDB
- **Authentication**: JWT (JSON Web Tokens)

---

## 🚀 Quick Start

### Prerequisites

- Python 3.8+
- Node.js 18+
- MongoDB running locally or remotely configured

### 1. Backend Setup

```bash
cd backend

# Install Python dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your MongoDB connection string

# Seed test data
python scripts/seed_testing_phase.py
python scripts/seed-v3.py

# Start Flask server
python run.py
```

Backend will run on `http://localhost:5000`

### 2. Frontend Setup

```bash
cd frontend/cmms_fe_nextjs

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend will run on `http://localhost:3000`

---

## 👤 Test Accounts

Use these credentials to test the system:

| Username        | Password | Role       | Purpose                                |
| --------------- | -------- | ---------- | -------------------------------------- |
| supervisor1test | test123  | Supervisor | Create schedules, review work          |
| operator1test   | test123  | Operator   | Execute work orders, submit for review |
| supervisor3test | test123  | Supervisor | Alternative supervisor account         |

---

## 📊 System Workflow

### Step-by-Step Process

#### 1. Supervisor Creates Maintenance Schedule

- Navigate to `/admin/maintenance-scheduling`
- Select a machine (e.g., CNC Mill A)
- Choose an operator (e.g., operator1test)
- Set schedule date and deadline
- Submit the schedule

**Behind the scenes:**

- System automatically creates a Work Order
- Work Order is assigned to the selected operator with status "Issued"

#### 2. Operator Views Assigned Work Order

- Navigate to `/admin/work-orders`
- See list of work orders (status: "Issued")
- Click "Start" to begin work (changes to "In Progress")

#### 3. Operator Performs Maintenance

- Complete the maintenance tasks per the schedule
- Document what was done
- Note any issues or parts used

#### 4. Operator Submits for Review

- Click "Submit" button on the work order
- Fill in form:
  - **Actions Taken**: Describe what was done
  - **Submission Notes**: Additional details or observations
- Submit to supervisor

**Behind the scenes:**

- Work Order status changes to "Pending Review"
- System automatically creates a Compliance Review record
- Supervisor is notified

#### 5. Supervisor Reviews Submitted Work

- Navigate to `/admin/compliance-review`
- See pending reviews from operators
- Review the details (actions taken, notes, etc.)

#### 6. Supervisor Approves or Rejects

- **APPROVE**: Work is satisfactory
  - Work Order status → "Completed"
  - Compliance Review → "Approved"
- **REJECT**: Work needs fixing
  - Work Order status → "Rework Required"
  - Compliance Review → "Rejected"
  - Operator receives feedback

**Workflow Complete!**

---

## 🔐 Role-Based Access Control

### Supervisor Can Access

- ✅ `/admin/maintenance-scheduling` - Create schedules
- ✅ `/admin/compliance-review` - Review work
- ✅ `/admin/machines` - View machines
- ✅ `/admin/inventory` - View parts
- ✅ `/admin/maintenance-history` - View history
- ✅ `/admin/users` - View team members
- ✅ `/admin/profile` - View own profile
- ❌ `/admin/work-orders` - No (403 Forbidden)

### Operator Can Access

- ✅ `/admin/work-orders` - Manage assignments
- ✅ `/admin/machines` - View machines
- ✅ `/admin/inventory` - View parts
- ✅ `/admin/users` - View team members
- ✅ `/admin/profile` - View own profile
- ❌ `/admin/maintenance-scheduling` - No (403 Forbidden)
- ❌ `/admin/compliance-review` - No (403 Forbidden)

---

## 📡 API Endpoints

### Authentication

- `POST /auth/login` - Login with username/password
- `GET /auth/profile` - Get current user profile (JWT required)
- `GET /auth/users` - Get all users in workplace (JWT required)

### Supervisor Endpoints

- `POST /api/maintenance-schedules/` - Create schedule
- `GET /api/maintenance-schedules/` - List schedules
- `GET /api/compliance-reviews/` - List pending reviews
- `POST /api/compliance-reviews/{id}/approve` - Approve work
- `POST /api/compliance-reviews/{id}/reject` - Reject work

### Operator Endpoints

- `GET /api/work-orders/` - List assigned work orders
- `POST /api/work-orders/{id}/start` - Start work order
- `POST /api/work-orders/{id}/submit` - Submit for review
- `POST /api/work-orders/{id}/complete` - Mark complete

### Shared Endpoints

- `GET /api/machines/` - List machines
- `GET /api/inventory/` - List parts inventory
- `GET /api/maintenance-history/` - List maintenance history

---

## 📝 Response Format

All API responses follow a standard format:

**Success (200):**

```json
{
  "msg": "OK",
  "data": [...]
}
```

**Error (4xx/5xx):**

```json
{
  "msg": "Error description",
  "error": "Additional details"
}
```

---

## ⚠️ Error Handling

### 401 Unauthorized

- **Cause**: Missing or expired JWT token
- **UI Response**: "Your session has expired. Please log in again."
- **Action**: Clear token and redirect to login page

### 403 Forbidden

- **Cause**: User role doesn't have permission for this action
- **UI Response**: Yellow banner with specific message (e.g., "You do not have permission to view work orders")
- **Action**: Stay on page, show friendly error

### 404 Not Found

- **Cause**: Resource doesn't exist
- **UI Response**: Generic "Not found" error
- **Action**: Show error message

### 500 Server Error

- **Cause**: Backend processing error
- **UI Response**: "An error occurred. Please try again."
- **Action**: Retry or contact support

---

## 🗄️ Database Schema

### Key Collections

**Users**

```
{
  username: string,
  password_hash: string,
  role: "supervisor" | "operator" | "unassigned",
  first_name: string,
  last_name: string,
  workplace_location: string,
  created_at: timestamp
}
```

**MaintenanceSchedules**

```
{
  machine_code: string,
  schedule: date,
  deadline: date,
  operator: string (user reference),
  supervisor: string (user reference),
  work_order_code: string,
  description: string,
  work_order_type: "Preventive" | "Corrective" | "Emergency"
}
```

**WorkOrders**

```
{
  work_order_code: string,
  schedule_id: reference,
  machine_code: string,
  operator: string,
  supervisor: string,
  work_order_status: "Issued" | "In Progress" | "Pending Review" | "Completed" | "Rework Required",
  reported_issue: string,
  actions_taken: string,
  submission_notes: string,
  started_at: timestamp,
  submitted_at: timestamp,
  completed_at: timestamp
}
```

**ComplianceReviews**

```
{
  review_code: string,
  work_order_code: string,
  reviewer: string (supervisor),
  status: "Pending" | "Approved" | "Rejected",
  findings: string,
  actions: string,
  comments: string,
  decided_at: timestamp
}
```

---

## 🧪 Testing

### Run Smoke Tests

```bash
# Backend API tests
python3 << 'EOF'
import json, requests
token = requests.post('http://localhost:5000/auth/login',
  json={'username':'supervisor1test', 'password':'test123'}).json()['access_token']
headers = {'Authorization': f'Bearer {token}'}
print(requests.get('http://localhost:5000/auth/profile', headers=headers).json())
EOF
```

### Frontend Build

```bash
cd frontend/cmms_fe_nextjs
npm run build
```

---

## 📚 Documentation Files

- `WORKFLOW.md` - Detailed workflow documentation
- `WORKFLOW_DIAGRAMS.md` - Visual diagrams and flowcharts
- `IMPLEMENTATION_SUMMARY.md` - Technical implementation details

---

## 🔧 Configuration

### Backend (.env)

```
MONGODB_URI=mongodb://localhost:27017/cmms
JWT_SECRET_KEY=your_secret_key_here
FLASK_ENV=development
```

### Frontend (.env.local)

```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## 🐛 Troubleshooting

### Backend not starting

```bash
# Check MongoDB connection
mongosh mongodb://localhost:27017/cmms

# Check Python dependencies
pip install -r requirements.txt

# Check port 5000 is available
lsof -i :5000
```

### Frontend build errors

```bash
# Clear cache and rebuild
rm -rf .next node_modules
npm install
npm run build
```

### Login not working

- Verify user exists in database
- Check password is correct
- Ensure JWT_SECRET_KEY is configured
- Check MongoDB is running

---

## 📈 Future Enhancements

- [ ] Dashboard with metrics and pending counts
- [ ] Email notifications for new work orders
- [ ] Multi-location support with filtering
- [ ] Advanced reporting and analytics
- [ ] Maintenance history charts and trends
- [ ] Mobile app support
- [ ] Document uploads for work orders
- [ ] Integration with IoT sensors for predictive maintenance

---

## 📄 License

[Your License Here]

---

## 👥 Support

For issues or questions, please contact the development team or create an issue in the repository.

---

**Last Updated**: November 13, 2025  
**Status**: Production Ready ✓
