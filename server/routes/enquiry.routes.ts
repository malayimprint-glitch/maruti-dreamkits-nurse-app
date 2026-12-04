import { Router } from 'express';
import {
  submitAgencyDemoEnquiry,
  submitFamilyCareEnquiry,
} from '../controllers/enquiry.controller';
import { enquiryRateLimiter } from '../middleware/rateLimit.middleware';

export const enquiryRouter = Router();

// Public submission-only endpoints (no public GET endpoints to preserve lead & patient confidentiality)
enquiryRouter.post('/agency-demo', enquiryRateLimiter, submitAgencyDemoEnquiry);
enquiryRouter.post('/family-care', enquiryRateLimiter, submitFamilyCareEnquiry);
