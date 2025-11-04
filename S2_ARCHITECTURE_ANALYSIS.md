# S2 Architecture Analysis & Recommendations

**Date**: 2025-01-26  
**Issue**: S2 records not being appended/read after student frontend updates with reading progress

---

## Current Architecture Analysis

### Data Flow (As Implemented)

```
Student Frontend (classroom-progress.service.ts)
  ↓ HTTP POST /api/classroom/update-progress
Backend API (classroom.routes.js)
  ↓ classroomS2Service.updateProgress()
S2 Service (classroom-s2.service.js)
  ↓ POST /v1/streams/{stream}/records
S2.dev (Basin: lingo-app, Stream: session-{sessionId})
  ↓ SSE GET /v1/streams/{stream}/records
Teacher Frontend (useClassroomSSE.ts)
```

**This is actually the CORRECT architecture** - the backend IS talking to S2.

---

## Issues Identified

### 1. **SSE Connection Parameters**
**Location**: `backend/services/classroom-s2.service.js:282`

```javascript
const url = `${basePath}/v1/streams/${session.streamName}/records?minSeqNum=${lastSeqNum + 1}&wait=3600`;
```

**Problem**: Using `minSeqNum` instead of S2's documented `seq_num` parameter.

**Fix**: According to S2 docs, the parameter should be `seq_num`:
```javascript
const url = `${basePath}/v1/streams/${session.streamName}/records?seq_num=${lastSeqNum + 1}&wait=3600`;
```

---

### 2. **Missing Stream Initialization**
**Location**: `backend/services/classroom-s2.service.js:82-86`

```javascript
// Store session metadata
// Note: Stream will be auto-created by S2 on first append or read
```

**Problem**: Relying on auto-creation without explicit basin configuration check.

**Recommendation**: Verify basin exists and is configured with `create_stream_on_append: true`:

```javascript
async createSession(classroomId, sessionId, metadata) {
  // 1. Verify basin exists and is configured
  const basinConfig = await this._verifyBasinConfig();
  
  // 2. Optionally create stream explicitly for better error handling
  await this._createStreamIfNeeded(streamName);
  
  // 3. Then store session metadata
  // ...
}
```

---

### 3. **SSE Parsing Issues**
**Location**: `backend/services/classroom-s2.service.js:218-265`

**Problems**:
- Complex manual SSE parsing logic
- Potential race conditions with `eventData` concatenation
- Missing proper handling of multi-line data fields

**From S2 Docs**: SSE format is:
```
event: batch
id: 4,5,74
data: {"records":[{"seq_num":4,"timestamp":1750101582144,"body":"hello"}],"tail":{"seq_num":5,"timestamp":1750101582144}}
```

**Current Code Issue**: Line 232 concatenates `eventData += line.substring(5).trim();` but doesn't handle multi-line JSON properly.

**Fix**: Use proper SSE parser or improve parsing:
```javascript
} else if (line.startsWith('data:')) {
  // Don't trim - JSON might have significant whitespace
  eventData += line.substring(5);
  // Only process when we hit empty line
}
```

---

### 4. **Record Body Format Mismatch**
**Location**: `backend/services/classroom-s2.service.js:242-248`

```javascript
const data = JSON.parse(record.body);
console.log(`[ClassroomS2Service] Calling callback with record: type=${data.type}, studentId=${data.studentId}`);
callback(data);
```

**Problem**: Assumes `record.body` is already a string. According to S2 docs, record structure is:
```json
{
  "seq_num": 1,
  "timestamp": 1234567890,
  "body": "base64_or_utf8_string",
  "headers": []
}
```

**Fix**: Handle potential encoding issues:
```javascript
try {
  // S2 may return body as base64 or raw UTF-8
  let bodyText = record.body;
  if (typeof bodyText !== 'string') {
    bodyText = String(bodyText);
  }
  const data = JSON.parse(bodyText);
  callback(data);
} catch (e) {
  console.error('[ClassroomS2Service] Error parsing record:', e);
}
```

---

### 5. **Missing Error Recovery**
**Location**: `backend/services/classroom-s2.service.js:314-332`

**Problem**: Reconnection logic exists but doesn't preserve sequence number state properly.

**Fix**: Persist `lastSeqNum` across reconnections:
```javascript
// Store lastSeqNum in session object
session.lastSeqNum = lastSeqNum;

// On reconnect, read from session
const startSeqNum = session.lastSeqNum + 1;
```

---

### 6. **Frontend Progress Calculation**
**Location**: `frontend/src/services/classroom-progress.service.ts:157-162`

```javascript
const calculatedProgress = progress !== undefined ? progress : (totalParagraphs > 0
  ? Math.round(((currentParagraph + 1) / totalParagraphs) * 100)
  : 0);
```

**Issue**: Progress sent from frontend but also calculated in backend. This creates potential for drift.

**Recommendation**: Backend should be source of truth:
```typescript
// Frontend: Send raw data only
const requestBody = {
  sessionId,
  studentId,
  currentParagraph,
  totalParagraphs,
  status,
  timestamp
};

// Backend: Calculate progress
const progress = totalParagraphs > 0
  ? Math.round(((currentParagraph + 1) / totalParagraphs) * 100)
  : 0;
```

---

## Architectural Recommendations

### ✅ Keep Current Architecture
**The current "backend talks to S2" architecture is correct.** Do NOT move S2 calls to frontend.

**Reasons**:
1. **Security**: S2 access tokens stay server-side
2. **Consistency**: Backend is single source of truth
3. **Error Handling**: Centralized retry logic
4. **Cost Control**: Backend can batch/throttle requests

---

### 🔧 Recommended Fixes (Priority Order)

#### **Priority 1: Critical Fixes**

1. **Fix SSE parameter name**
   - Change `minSeqNum` to `seq_num` in SSE URL

2. **Fix SSE parsing**
   - Handle multi-line data fields properly
   - Don't trim JSON data

3. **Add explicit error logging**
   - Log every S2 API call with request/response
   - Add structured logging for debugging

#### **Priority 2: Reliability Improvements**

4. **Add basin verification**
   ```javascript
   async _verifyBasinConfig() {
     const config = await this._s2Request('GET', `/v1/basins/${this.basinName}/config`);
     if (!config.create_stream_on_append) {
       console.warn('[S2] Basin not configured for auto-stream creation');
     }
     return config;
   }
   ```

5. **Implement sequence number persistence**
   ```javascript
   // Store in session object
   session.lastReadSeqNum = lastSeqNum;
   
   // On reconnect, resume from last read
   const startSeqNum = session.lastReadSeqNum || 0;
   ```

6. **Add health check endpoint**
   ```javascript
   router.get('/health/s2', async (req, res) => {
     const isHealthy = await classroomS2Service.checkHealth();
     res.json({ healthy: isHealthy });
   });
   ```

#### **Priority 3: Architecture Enhancements**

7. **Consider Python SDK for better SSE handling**
   - S2's Python SDK has mature `read_session()` support
   - If staying with Node.js, consider using an SSE library instead of manual parsing

8. **Add append batching**
   ```javascript
   // Instead of appending every progress update immediately
   // Batch updates every 2-5 seconds
   class BatchedS2Service {
     constructor() {
       this.pendingRecords = [];
       this.flushInterval = setInterval(() => this.flush(), 2000);
     }
     
     async append(record) {
       this.pendingRecords.push(record);
     }
     
     async flush() {
       if (this.pendingRecords.length > 0) {
         await this._s2Request('POST', `/v1/streams/${stream}/records`, {
           records: this.pendingRecords
         });
         this.pendingRecords = [];
       }
     }
   }
   ```

9. **Add metrics/monitoring**
   ```javascript
   // Track S2 performance
   const metrics = {
     appendCount: 0,
     appendErrors: 0,
     sseReconnects: 0,
     lastAppendTime: null
   };
   ```

---

## 🚨 CRITICAL BUG FOUND: Hardcoded Progress Values

### Issue Location
**File**: `backend/routes/classroom.routes.js`  
**Lines**: 282-291

### The Bug
When a teacher connects via SSE (`/api/classroom/subscribe/:sessionId`), the system broadcasts all existing students to the teacher. However, it sends **HARDCODED** progress values:

```javascript
// Line 282-291
for (const student of session.students) {
  const studentJoinEvent = {
    type: 'student_join',
    sessionId,
    studentId: student.studentId,
    studentName: student.studentName,
    progress: 0,           // ← HARDCODED! Should be actual progress
    currentParagraph: 0,   // ← HARDCODED! Should be actual paragraph
    status: 'idle',
    timestamp: Date.now()
  };
  res.write(`data: ${JSON.stringify(studentJoinEvent)}\n\n`);
}
```

### Why This Causes 7% / 14% Progress

If `totalParagraphs = 14` (common story length):
- `currentParagraph = 0` → `(0+1)/14 = 7%`
- `currentParagraph = 1` → `(1+1)/14 = 14%`

The student name updates correctly because it's pulled from `session.students`, but progress/currentParagraph are hardcoded!

### Root Cause

The `session.students` array (stored in routes-level memory) only contains:
```javascript
{
  studentId,
  studentName,
  joinedAt
}
```

It does **NOT** store the student's current progress! Progress is only stored in:
1. S2 stream records (append-only)
2. `classroomS2Service.sessions.get(sessionId).students` (a Map in S2 service)

But the routes layer doesn't have access to the S2 service's student state!

### The Fix

**Option 1: Query S2 Service for Student State**
```javascript
// Get actual student progress from S2 service
const s2Session = classroomS2Service.getSession(sessionId);
const s2Students = s2Session?.students || [];

for (const student of session.students) {
  // Find matching student in S2 service
  const s2Student = s2Students.find(s => s.studentId === student.studentId);
  
  const studentJoinEvent = {
    type: 'student_join',
    sessionId,
    studentId: student.studentId,
    studentName: student.studentName,
    progress: s2Student?.progress || 0,
    currentParagraph: s2Student?.currentParagraph || 0,
    status: s2Student?.status || 'idle',
    timestamp: Date.now()
  };
  res.write(`data: ${JSON.stringify(studentJoinEvent)}\n\n`);
}
```

**Option 2: Store Progress in Routes-Level Session**
Update `session.students` whenever progress is updated:

```javascript
// In /update-progress endpoint (after S2 update)
const student = session.students.find(s => s.studentId === studentId);
if (student) {
  student.progress = calculatedProgress;
  student.currentParagraph = currentParagraph;
  student.status = finalStatus;
  student.lastUpdate = Date.now();
}
```

**Option 3: Read from S2 Stream**
Query the S2 stream for the latest progress for each student (expensive, not recommended).

### Recommended Solution

**Use Option 1** because:
1. S2 service already tracks student state in memory
2. No duplicate state management needed
3. Minimal code changes
4. Single source of truth (S2 service)

---

## Testing Recommendations

### 1. **Verify S2 Connection**
```bash
# Test basin exists
curl -H "Authorization: Bearer ${S2_ACCESS_TOKEN}" \
  https://aws.s2.dev/v1/basins/lingo-app/config

# Test stream creation
curl -X POST -H "Authorization: Bearer ${S2_ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  https://lingo-app.b.aws.s2.dev/v1/streams/test-stream/records \
  -d '{"records":[{"body":"test"}]}'
```

### 2. **Test SSE Connection**
```bash
# Verify SSE works with correct parameter
curl -H "Authorization: Bearer ${S2_ACCESS_TOKEN}" \
  -H "Accept: text/event-stream" \
  "https://lingo-app.b.aws.s2.dev/v1/streams/session-test/records?seq_num=0&wait=60"
```

### 3. **Load Test**
```javascript
// Simulate 10 students updating every 5 seconds
for (let i = 0; i < 10; i++) {
  setInterval(async () => {
    await fetch('http://localhost:8080/api/classroom/update-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'test-session',
        studentId: `student${i}`,
        currentParagraph: Math.floor(Math.random() * 10),
        totalParagraphs: 10
      })
    });
  }, 5000);
}
```

---

## Summary

**Current Architecture**: ✅ Correct (Backend → S2)  
**Main Issue**: SSE parameter naming and parsing bugs  
**Quick Win**: Change `minSeqNum` to `seq_num`  
**Long-term**: Add batching, better error handling, monitoring

The architecture doesn't need a refactor - it needs bug fixes and reliability improvements.