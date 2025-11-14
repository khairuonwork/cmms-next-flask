# CMMS Workflow Diagram

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     CMMS System Architecture                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────┐          ┌──────────────────────┐     │
│  │   SUPERVISOR UI      │          │   OPERATOR UI        │     │
│  │  ─────────────────   │          │  ──────────────────  │     │
│  │ • Maintenance        │          │ • Work Orders        │     │
│  │   Scheduling         │          │ • Start Work         │     │
│  │ • Compliance Review  │          │ • Submit for Review  │     │
│  │ • Create Schedules   │          │ • Complete Tasks     │     │
│  └──────────┬───────────┘          └──────────┬───────────┘     │
│             │                                  │                  │
│             └──────────────┬───────────────────┘                  │
│                            │                                      │
│                   JWT TOKEN (Authorization)                       │
│                   Role: supervisor | operator                     │
│                            │                                      │
│        ┌───────────────────┴───────────────────┐                 │
│        │                                       │                 │
│  ┌─────▼──────────────────────────────────┬───▼───┐             │
│  │                                        │       │             │
│  │    FLASK API (Backend)                 │ ROLES │             │
│  │  ──────────────────────────            │ ────  │             │
│  │ • /auth/login                          │       │             │
│  │ • /auth/profile                        │       │             │
│  │ • /api/machines/                       │ *Both │             │
│  │ • /api/inventory/                      │       │             │
│  │ • /api/maintenance-history/            │       │             │
│  │ • /api/maintenance-schedules/          │ Sv♦   │             │
│  │ • /api/work-orders/                    │ Op♦   │             │
│  │ • /api/compliance-reviews/             │ Sv♦   │             │
│  │ • /api/users/                          │ *Both │             │
│  │                                        │       │             │
│  └────────────────────────────────────────┴───────┘             │
│        │                                                          │
│        │ MongoDB (MongoEngine)                                   │
│        │                                                          │
│  ┌─────▼──────────────────────────────────────┐                │
│  │  DATA MODELS                               │                │
│  │  ─────────────────                        │                │
│  │  • Users                                   │                │
│  │  • Machines                                │                │
│  │  • MaintenanceSchedules                    │                │
│  │  • WorkOrders                              │                │
│  │  • ComplianceReviews                       │                │
│  │  • Inventory                               │                │
│  │  • MaintenanceHistory                      │                │
│  │  • Parts                                   │                │
│  └────────────────────────────────────────────┘                │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

## Complete Workflow Sequence

```
┌────────────────┐                                  ┌──────────────┐
│  SUPERVISOR    │                                  │  OPERATOR    │
│  (Kresna)      │                                  │  (Daffa)     │
└────────┬────────┘                                  └──────┬───────┘
         │                                                   │
         │ 1. LOGIN (supervisor1test / test123)              │
         │ ──────────────────────────────►                  │
         │ JWT Token: role="supervisor"                     │
         │◄──────────────────────────────                   │
         │                                                   │
         │ 2. CREATE MAINTENANCE SCHEDULE                    │
         │ (CNC-A-001, Daffa, Nov 15, 2025)                │
         │ ──────────────────────────────►                  │
         │ POST /api/maintenance-schedules/                 │
         │◄──────────────────────────────                   │
         │                                                   │
         │ ╔═══════════════════════════════════════════╗    │
         │ ║  SYSTEM AUTO-ACTION:                      ║    │
         │ ║  - Creates WorkOrder                      ║    │
         │ ║  - Assigns to operator1test               ║    │
         │ ║  - Status: "Issued"                       ║    │
         │ ║  - Notifies operator                      ║    │
         │ ╚═══════════════════════════════════════════╝    │
         │                                                   │
         │                                   3. LOGIN (operator1test / test123)
         │                                   JWT Token: role="operator"
         │                                   ◄──────────────────────────────
         │                                                   │
         │                                   4. VIEW WORK ORDERS
         │                                   GET /api/work-orders/
         │                                   ►──────────────────────────────
         │                                   [WO-001: Issued]
         │                                   ◄──────────────────────────────
         │                                                   │
         │                                   5. START WORK ORDER
         │                                   POST /api/work-orders/WO-001/start
         │                                   Status: Issued → In Progress
         │                                   ►──────────────────────────────
         │                                                   │
         │                                   6. PERFORM MAINTENANCE
         │                                   (Actual work on machine)
         │                                   [2 hours]
         │                                                   │
         │                                   7. SUBMIT FOR REVIEW
         │                                   POST /api/work-orders/WO-001/submit
         │                                   Form: {
         │                                      actions_taken: "Changed oil...",
         │                                      submission_notes: "Machine...",
         │                                      parts_used: [...]
         │                                   }
         │                                   Status: In Progress → Pending Review
         │                                   ►──────────────────────────────
         │                                                   │
         │ ╔═══════════════════════════════════════════╗    │
         │ ║  SYSTEM AUTO-ACTION:                      ║    │
         │ ║  - Creates ComplianceReview               ║    │
         │ ║  - Links WorkOrder → ComplianceReview     ║    │
         │ ║  - Status: "Pending"                      ║    │
         │ ║  - Notifies supervisor                    ║    │
         │ ╚═══════════════════════════════════════════╝    │
         │                                                   │
         │ 8. VIEW COMPLIANCE REVIEWS                       │
         │ GET /api/compliance-reviews/                     │
         │◄──────────────────────────────                   │
         │ [CR-001: WO-001 Pending]                        │
         │                                                   │
         │ 9. REVIEW OPERATOR'S WORK                        │
         │ Actions: "Changed oil, replaced filter"         │
         │ Issues: None noted                              │
         │ Status: Looks good ✓                            │
         │                                                   │
         │ 10. APPROVE WORK ORDER                          │
         │ POST /api/compliance-reviews/CR-001/approve     │
         │ {findings: "...", comments: "..."}             │
         │ ──────────────────────────────►                │
         │ Status: Pending → Approved                      │
         │◄──────────────────────────────                   │
         │                                                   │
         │ ╔═══════════════════════════════════════════╗    │
         │ ║  SYSTEM AUTO-ACTION:                      ║    │
         │ ║  - Updates WorkOrder → "Completed"        ║    │
         │ ║  - Notifies operator                      ║    │
         │ ║  - Records in MaintenanceHistory          ║    │
         │ ║  - Updates machine status if needed       ║    │
         │ ╚═══════════════════════════════════════════╝    │
         │                                                   │
         │                                   11. WORK ORDER COMPLETED
         │                                   Status: Completed ✓
         │                                   Approved by: Kresna Wijaya
         │                                                   │
         │◄────────────────────────── END OF WORKFLOW ──────►│
         │                                                   │

```

## Access Control Matrix

```
┌─────────────────────────────────────────────────────────────────────┐
│                      ROLE-BASED ACCESS MATRIX                        │
├───────────────────────────┬──────────────┬────────────┬─────────────┤
│ Endpoint                  │ Supervisor   │ Operator   │ Unassigned  │
├───────────────────────────┼──────────────┼────────────┼─────────────┤
│ GET /api/machines/        │ ✓ Allow      │ ✓ Allow    │ ✗ Deny      │
│ GET /api/inventory/       │ ✓ Allow      │ ✓ Allow    │ ✗ Deny      │
│ GET /api/maintenance-     │ ✓ Allow      │ ✗ Deny     │ ✗ Deny      │
│     schedules/            │              │            │             │
│ POST /api/maintenance-    │ ✓ Allow      │ ✗ Deny     │ ✗ Deny      │
│      schedules/           │              │            │             │
│ GET /api/work-orders/     │ ✗ Deny 403   │ ✓ Allow    │ ✓ Allow     │
│ POST /api/work-orders/    │ ✗ Deny 403   │ ✓ Allow    │ ✓ Allow     │
│      {id}/start           │              │            │             │
│ POST /api/work-orders/    │ ✗ Deny 403   │ ✓ Allow    │ ✓ Allow     │
│      {id}/submit          │              │            │             │
│ GET /api/compliance-      │ ✓ Allow      │ ✗ Deny     │ ✗ Deny      │
│     reviews/              │              │            │             │
│ POST /api/compliance-     │ ✓ Allow      │ ✗ Deny     │ ✗ Deny      │
│      reviews/{id}/approve │              │            │             │
│ POST /api/compliance-     │ ✓ Allow      │ ✗ Deny     │ ✗ Deny      │
│      reviews/{id}/reject  │              │            │             │
│ GET /auth/profile         │ ✓ Allow      │ ✓ Allow    │ ✓ Allow     │
│ GET /auth/users           │ ✓ Allow      │ ✓ Allow    │ ✓ Allow     │
└───────────────────────────┴──────────────┴────────────┴─────────────┘
```

## Error Handling Flow

```
┌─────────────────────┐
│  API Request Made   │
└──────────┬──────────┘
           │
           ▼
    ┌──────────────┐
    │ Check Token? │
    └──┬───────┬───┘
       │       │
      YES    NO
       │      │
       │      ▼
       │   ┌─────────────────┐
       │   │ Return 401      │
       │   │ Missing Token   │
       │   └────────┬────────┘
       │            │
       │            ▼
       │    ┌──────────────────────┐
       │    │ Frontend: Clear Token │
       │    │ Redirect to /auth/   │
       │    └──────────────────────┘
       │
       ▼
    ┌──────────────────┐
    │ Validate JWT Sig │
    └──┬───────┬───────┘
       │       │
      VALID  INVALID
       │       │
       │       ▼
       │    ┌─────────────────┐
       │    │ Return 401      │
       │    │ Invalid Token   │
       │    └─────────────────┘
       │
       ▼
    ┌──────────────────┐
    │ Check User Role  │
    └──┬───────┬───────┘
       │       │
    IN LIST  NOT IN LIST
       │       │
       │       ▼
       │    ┌──────────────────────┐
       │    │ Return 403           │
       │    │ Permission Denied    │
       │    └────────┬─────────────┘
       │             │
       │             ▼
       │    ┌──────────────────────┐
       │    │ Frontend: Show Yellow│
       │    │ "Permission Denied"  │
       │    └──────────────────────┘
       │
       ▼
    ┌──────────────────┐
    │ Execute Endpoint │
    └──┬───────┬───────┘
       │       │
     SUCCESS ERROR
       │       │
       │       ▼
       │    ┌──────────────────┐
       │    │ Return Error JSON│
       │    └──────────────────┘
       │
       ▼
    ┌─────────────────────┐
    │ Return 200 + {data} │
    │ or 201, 204, etc    │
    └─────────────────────┘
```

## Status Lifecycle Diagram

```
                    WORK ORDER STATUS FLOW
                    ════════════════════════

                         ┌──────────────┐
                         │   ISSUED     │
                         │   (Assigned) │
                         └──────┬───────┘
                                │
                        Operator clicks
                           "Start"
                                │
                                ▼
                         ┌──────────────┐
                         │ IN PROGRESS  │
                         │  (Working)   │
                         └──────┬───────┘
                                │
                        Operator completes
                         & clicks "Submit"
                                │
                                ▼
                         ┌──────────────┐
                         │PENDING REVIEW│
                         │  (Submitted) │
                         └─────┬─────┬──┘
                               │     │
                        Supervisor Reviews
                         /         \
                        /           \
                   APPROVE      REJECT
                      │              │
                      ▼              ▼
               ┌──────────────┐  ┌──────────────────┐
               │  COMPLETED   │  │REWORK REQUIRED   │
               │  (Approved)  │  │  (Needs Fix)     │
               └──────────────┘  └────────┬─────────┘
                                          │
                                     Operator
                                    Resubmits
                                          │
                                ┌─────────▼──────────┐
                                │PENDING REVIEW AGAIN│
                                └────────────────────┘


                 COMPLIANCE REVIEW STATUS FLOW
                 ═════════════════════════════

                      ┌──────────────┐
                      │   PENDING    │
                      │  (Review WO) │
                      └──────┬───────┘
                             │
                      Supervisor Reviews
                       /            \
                      /              \
                  APPROVE        REJECT
                     │               │
                     ▼               ▼
              ┌──────────────┐  ┌──────────────┐
              │  APPROVED    │  │  REJECTED    │
              │  (Accepted)  │  │  (Rejected)  │
              └──────────────┘  └──────────────┘
```

---

## Summary: Role Responsibilities

```
╔═══════════════════════════════════════════════════════════════════╗
║                    SUPERVISOR RESPONSIBILITIES                    ║
╠═══════════════════════════════════════════════════════════════════╣
║                                                                   ║
║  1. CREATE MAINTENANCE SCHEDULES                                 ║
║     ├─ Define what maintenance needs to be done                 ║
║     ├─ When it should be done (schedule date)                   ║
║     ├─ Who should do it (assign operator)                       ║
║     └─ System auto-creates work order for operator              ║
║                                                                   ║
║  2. REVIEW COMPLIANCE                                           ║
║     ├─ Monitor submitted work orders                            ║
║     ├─ Verify operator completed maintenance correctly          ║
║     ├─ Check actions taken and notes                            ║
║     ├─ APPROVE if satisfied (mark completed)                    ║
║     └─ REJECT if needs rework (request fixes)                   ║
║                                                                   ║
║  3. VIEW REPORTS                                                ║
║     ├─ Maintenance history                                      ║
║     ├─ Machine status                                           ║
║     └─ Inventory levels                                         ║
║                                                                   ║
╚═══════════════════════════════════════════════════════════════════╝

╔═══════════════════════════════════════════════════════════════════╗
║                     OPERATOR RESPONSIBILITIES                     ║
╠═══════════════════════════════════════════════════════════════════╣
║                                                                   ║
║  1. RECEIVE WORK ORDERS                                          ║
║     └─ Get work orders created by supervisor                     ║
║                                                                   ║
║  2. PERFORM MAINTENANCE                                         ║
║     ├─ Start the work order                                      ║
║     ├─ Follow the maintenance schedule                           ║
║     ├─ Use required parts from inventory                         ║
║     └─ Document actions taken                                    ║
║                                                                   ║
║  3. SUBMIT FOR REVIEW                                           ║
║     ├─ Fill in actions taken (what was done)                    ║
║     ├─ Add submission notes (issues found, solutions)            ║
║     └─ Submit to supervisor for approval                         ║
║                                                                   ║
║  4. RECEIVE FEEDBACK                                            ║
║     ├─ If APPROVED: Work order completed ✓                       ║
║     └─ If REJECTED: Read feedback, fix issues, resubmit         ║
║                                                                   ║
║  5. VIEW REPORTS                                                ║
║     ├─ Own work order history                                    ║
║     ├─ Machine status                                            ║
║     └─ Available parts inventory                                 ║
║                                                                   ║
╚═══════════════════════════════════════════════════════════════════╝
```
