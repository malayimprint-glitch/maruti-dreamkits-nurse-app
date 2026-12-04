import { Router } from 'express';
import {
  addCommunityComment,
  createCommunityPost,
  createSupportTicket,
  listCommunityPosts,
  listNotifications,
  listSupportTickets,
  markAllNotificationsRead,
  reportCommunityPost,
  toggleCommunityLike,
} from '../controllers/community.controller';
import { requireAuth, requirePermission } from '../middleware/auth.middleware';

export const communityRouter = Router();

communityRouter.get('/community/posts', requirePermission('community:participate'), listCommunityPosts);
communityRouter.post('/community/posts', requirePermission('community:participate'), createCommunityPost);
communityRouter.post('/community/posts/:postId/like', requirePermission('community:participate'), toggleCommunityLike);
communityRouter.post('/community/posts/:postId/comments', requirePermission('community:participate'), addCommunityComment);
communityRouter.post('/community/posts/:postId/report', requirePermission('community:participate'), reportCommunityPost);

communityRouter.get('/notifications', requireAuth, listNotifications);
communityRouter.post('/notifications/read-all', requireAuth, markAllNotificationsRead);

communityRouter.get('/support', requireAuth, listSupportTickets);
communityRouter.post('/support', requireAuth, createSupportTicket);
