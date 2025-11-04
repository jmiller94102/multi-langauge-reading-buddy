/**
 * Classroom Routes - Live Progress Monitoring Endpoints
 *
 * This module provides REST API endpoints for classroom session management
 * and real-time student progress tracking.
 *
 * Bug Fixes Applied:
 * - ✅ Fixed hardcoded progress values in teacher SSE broadcast
 *      Now queries S2 service for actual student state instead of hardcoded zeros
 */

const express = require('express');
const router = express.Router();
const classroomS2Service = require('../services/classroom-s2.service');

/**
 * Create a new classroom session
 *
 * POST /api/classroom/create-session
 * Body: { sessionId, classroomId?, teacherId?, metadata? }
 */
router.post('/create-session', async (req, res) => {
  try {
    const { sessionId, classroomId, teacherId, ...metadata } = req.body;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId is required'
      });
    }

    const session = await classroomS2Service.createSession(sessionId, {
      classroomId,
      teacherId,
      ...metadata
    });

    res.json({
      success: true,
      session: {
        sessionId: session.sessionId,
        streamName: session.streamName,
        createdAt: session.createdAt
      }
    });
  } catch (error) {
    console.error('[ClassroomRoutes] Create session error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Update student progress
 *
 * POST /api/classroom/update-progress
 * Body: { sessionId, studentId, studentName, progress, currentParagraph, status, totalParagraphs? }
 */
router.post('/update-progress', async (req, res) => {
  try {
    const {
      sessionId,
      studentId,
      studentName,
      progress,
      currentParagraph,
      status,
      totalParagraphs
    } = req.body;

    if (!sessionId || !studentId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId and studentId are required'
      });
    }

    const result = await classroomS2Service.appendProgress(sessionId, {
      studentId,
      studentName,
      progress,
      currentParagraph,
      status,
      totalParagraphs
    });

    res.json({
      success: true,
      result
    });
  } catch (error) {
    console.error('[ClassroomRoutes] Update progress error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Subscribe to session updates via SSE (Server-Sent Events)
 *
 * GET /api/classroom/subscribe/:sessionId
 *
 * CRITICAL FIX APPLIED:
 * When teacher connects, send actual student progress from S2 service,
 * not hardcoded zeros. This fixes the 0%, 7%, 14% bug.
 */
router.get('/subscribe/:sessionId', async (req, res) => {
  const { sessionId } = req.params;

  try {
    const session = classroomS2Service.getSession(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // Set up SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no' // Disable nginx buffering
    });

    // Send initial connection success event
    res.write(`data: ${JSON.stringify({
      type: 'connected',
      sessionId,
      timestamp: Date.now()
    })}\n\n`);

    // CRITICAL FIX: Get actual student progress from S2 service
    // Previously sent hardcoded zeros causing 7%/14% bug
    const s2Session = classroomS2Service.getSession(sessionId);
    const s2Students = s2Session?.students || [];

    // Send existing students with ACTUAL progress data
    if (session.students && session.students.length > 0) {
      console.log(`[ClassroomRoutes] Sending ${session.students.length} existing students with actual progress`);

      for (const student of session.students) {
        // Find student's actual progress from S2 service
        const s2Student = s2Students.find(s => s.studentId === student.studentId);

        const studentJoinEvent = {
          type: 'student_join',
          sessionId,
          studentId: student.studentId,
          studentName: student.studentName,
          // FIXED: Use actual progress from S2 service, not hardcoded zeros
          progress: s2Student?.progress || 0,
          currentParagraph: s2Student?.currentParagraph || 0,
          status: s2Student?.status || 'idle',
          joinedAt: student.joinedAt,
          timestamp: Date.now()
        };

        console.log(`[ClassroomRoutes] Student progress: ${student.studentName} - ${studentJoinEvent.progress}%`);
        res.write(`data: ${JSON.stringify(studentJoinEvent)}\n\n`);
      }
    }

    // Subscribe to new updates from S2 stream
    classroomS2Service.subscribeToSession(sessionId, (data) => {
      // Forward S2 updates to teacher
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }).catch(error => {
      console.error('[ClassroomRoutes] SSE subscription error:', error);
      res.write(`data: ${JSON.stringify({
        type: 'error',
        error: error.message,
        timestamp: Date.now()
      })}\n\n`);
    });

    // Send keepalive every 30 seconds
    const keepaliveInterval = setInterval(() => {
      res.write(`:keepalive ${Date.now()}\n\n`);
    }, 30000);

    // Clean up on connection close
    req.on('close', () => {
      console.log(`[ClassroomRoutes] SSE connection closed for session: ${sessionId}`);
      clearInterval(keepaliveInterval);
    });

  } catch (error) {
    console.error('[ClassroomRoutes] Subscribe error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
});

/**
 * Get session details
 *
 * GET /api/classroom/session/:sessionId
 */
router.get('/session/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = classroomS2Service.getSession(sessionId);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    res.json({
      success: true,
      session: {
        sessionId: session.sessionId,
        streamName: session.streamName,
        students: session.students,
        metadata: session.metadata,
        createdAt: session.createdAt
      }
    });
  } catch (error) {
    console.error('[ClassroomRoutes] Get session error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * End a session
 *
 * POST /api/classroom/end-session
 * Body: { sessionId }
 */
router.post('/end-session', (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId is required'
      });
    }

    const success = classroomS2Service.endSession(sessionId);

    if (!success) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    res.json({
      success: true,
      message: 'Session ended successfully'
    });
  } catch (error) {
    console.error('[ClassroomRoutes] End session error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Health check endpoint for classroom service
 *
 * GET /api/classroom/health
 */
router.get('/health', (req, res) => {
  try {
    const metrics = classroomS2Service.getMetrics();

    res.json({
      success: true,
      healthy: true,
      basinName: classroomS2Service.basinName,
      activeSessions: metrics.activeSessions,
      metrics: {
        appendCount: metrics.appendCount,
        appendErrors: metrics.appendErrors,
        sseReconnects: metrics.sseReconnects,
        lastAppendTime: metrics.lastAppendTime,
        lastError: metrics.lastError
      },
      timestamp: Date.now()
    });
  } catch (error) {
    console.error('[ClassroomRoutes] Health check error:', error);
    res.status(500).json({
      success: false,
      healthy: false,
      error: error.message,
      timestamp: Date.now()
    });
  }
});

/**
 * Verify basin configuration endpoint
 *
 * GET /api/classroom/verify-basin
 */
router.get('/verify-basin', async (req, res) => {
  try {
    const config = await classroomS2Service.verifyBasinConfig();

    res.json({
      success: true,
      config
    });
  } catch (error) {
    console.error('[ClassroomRoutes] Verify basin error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
