# CMMS Workflow Documentation

## Role-Based Access & Workflow

### 1. SUPERVISOR Flow

#### 1.1 Maintenance Schedule Management

- **Page**: `/admin/maintenance-scheduling`
- **Endpoint**: `POST /api/maintenance-schedules/`
- **Action**: Create maintenance schedules for machines
- **Fields**:
  - Machine Code
  - Schedule Date (when to perform maintenance)
  - Deadline
  - Description
  - Assigned Operator
  - Work Order Type (Preventive/Corrective/Emergency)

**Auto-Generated**: When supervisor creates a maintenance schedule:

- System automatically creates a Work Order
- Work Order is assigned to the operator
- Operator receives notification

#### 1.2 Compliance Review

- **Page**: `/admin/compliance-review`
- **Endpoint**: `GET /api/compliance-reviews/`
- **Action**: Review work orders submitted by operators
- **Workflow**:
  1. Operator completes work order and submits it (status: "Pending Review")
  2. Supervisor reviews the submitted work order details:
     - Actions taken
     - Submission notes
     - Parts used
     - Issues reported
  3. Supervisor decides:
     - **APPROVE**: Work order is completed successfully
     - **REJECT**: Requires rework (feedback to operator)

**Permissions**: ✓ Can access compliance reviews | ✗ Cannot directly access work orders (operator's domain)

---

### 2. OPERATOR Flow

#### 2.1 Work Order Management

- **Page**: `/admin/work-orders`
- **Endpoint**: `GET /api/work-orders/`
- **Assigned Tasks**: Work orders created by supervisor's maintenance schedules

#### 2.2 Work Order Lifecycle

1. **Status: Issued** → Operator receives new work order

   - Action: Click "Start" button
   - Endpoint: `POST /api/work-orders/{id}/start`
   - Changes status to: "In Progress"

2. **Status: In Progress** → Operator works on the maintenance

   - Perform maintenance tasks
   - Record actions taken
   - Note any issues found
   - Prepare submission

3. **Submit for Review**

   - Action: Click "Submit" button
   - Modal appears to fill in:
     - Actions Taken (what was done)
     - Submission Notes (additional details)
   - Endpoint: `POST /api/work-orders/{id}/submit`
   - Status changes to: "Pending Review"
   - **Auto-Action**: System creates ComplianceReview record for supervisor

4. **Status: Pending Review** → Waiting for supervisor approval

   - Operator cannot take further action
   - Supervisor reviews the submission

5. **After Supervisor Decision**:
   - If **APPROVED** → Status: "Completed"
   - If **REJECTED** → Status: "Rework Required"
     - Operator receives feedback
     - Can restart the work order or update submission

**Permissions**: ✓ Can access work orders | ✗ Cannot access compliance reviews (supervisor's domain)

---

## API Endpoints by Role

### Supervisor-Only Endpoints

| Endpoint                               | Method | Purpose                            |
| -------------------------------------- | ------ | ---------------------------------- |
| `/api/maintenance-schedules/`          | GET    | View all schedules                 |
| `/api/maintenance-schedules/`          | POST   | Create new schedule                |
| `/api/compliance-reviews/`             | GET    | View pending reviews               |
| `/api/compliance-reviews/{id}/approve` | POST   | Approve work order                 |
| `/api/compliance-reviews/{id}/reject`  | POST   | Reject work order (request rework) |

### Operator-Only Endpoints

| Endpoint                         | Method | Purpose                          |
| -------------------------------- | ------ | -------------------------------- |
| `/api/work-orders/`              | GET    | View assigned work orders        |
| `/api/work-orders/{id}/start`    | POST   | Start work on order              |
| `/api/work-orders/{id}/submit`   | POST   | Submit completed work for review |
| `/api/work-orders/{id}/complete` | POST   | Mark work order as complete      |

### Shared Endpoints

| Endpoint                    | Method | Purpose                      |
| --------------------------- | ------ | ---------------------------- |
| `/auth/profile`             | GET    | Get current user profile     |
| `/api/machines/`            | GET    | View available machines      |
| `/api/inventory/`           | GET    | View machine parts inventory |
| `/api/maintenance-history/` | GET    | View maintenance history     |

---

## Error Handling (Frontend)

### 403 Forbidden (Permission Denied)

- **Scenario**: User tries to access role-restricted resource
- **Response**: Clear message in yellow banner
- **Examples**:
  - Operator accessing `/admin/work-orders` as supervisor → "You do not have permission to view work orders"
  - Supervisor accessing compliance-reviews without supervisor role → "You do not have permission to view compliance reviews"

### 401 Unauthorized (Session Expired)

- **Scenario**: Token is missing or expired
- **Response**: "Your session has expired. Please log in again."
- **Action**: Frontend should redirect to login page

---

## Data Flow Example

```
SUPERVISOR creates Maintenance Schedule
    ↓
System auto-generates Work Order
    ↓
OPERATOR receives Work Order (status: Issued)
    ↓
OPERATOR clicks "Start" (status: In Progress)
    ↓
OPERATOR performs maintenance
    ↓
OPERATOR clicks "Submit" + fills form (status: Pending Review)
    ↓
System creates ComplianceReview
    ↓
SUPERVISOR reviews on compliance-review page
    ↓
SUPERVISOR clicks "Approve" or "Reject"
    ↓
If APPROVED: Work Order status → "Completed"
If REJECTED: Work Order status → "Rework Required"
```

---

## Current Status (Nov 13, 2025)

### ✓ Implemented

- [x] Role-based access control (JWT + @role_required decorator)
- [x] Supervisor: Create maintenance schedules
- [x] Supervisor: Review compliance (pending reviews)
- [x] Operator: View assigned work orders
- [x] Operator: Start, work on, submit work orders
- [x] Auto-generation of work orders from schedules
- [x] Auto-generation of compliance reviews when operator submits
- [x] Frontend error handling for 403/401
- [x] Normalized API responses (all return {msg, data} structure)

### ✓ Verified in Smoke Test

- Supervisor login: ✓
- Supervisor access to maintenance schedules: ✓
- Supervisor access to compliance reviews: ✓
- Supervisor DENIED access to work orders: ✓ (403)
- Operator login: ✓
- Operator access to work orders: ✓ (8 work orders available)
- Operator DENIED access to maintenance schedules: ✓ (403)
- Operator DENIED access to compliance reviews: ✓ (403)

### Test Data Available

- **Supervisor**: `supervisor1test` / `test123` (Kresna Wijaya)
- **Operator**: `operator1test` / `test123` (Daffa Khairul)
- **Machines**: 8 CNC/Manual mills in Workshop A
- **Maintenance Schedules**: 8 auto-seeded schedules (from seed-v3.py)
- **Work Orders**: 8 auto-generated from schedules

---

## Next Steps (Optional Enhancements)

1. **Notification System**: Alert operator when new work order is created
2. **Dashboard**: Show pending counts (work orders, reviews)
3. **History**: View past work orders and approval decisions
4. **Reporting**: Generate maintenance reports by machine/date
5. **Multi-location Support**: Filter data by workplace_location
