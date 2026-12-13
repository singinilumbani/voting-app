import { Router } from 'express';
import type { StationController } from '../controllers/station.controller.js';
import { requireHost } from '../middleware/require-host.js';
import type { VotingController } from '../controllers/voting.controller.js';
import type { AnalyticsController } from '../controllers/analytics.controller.js';
import type { RosterController } from '../controllers/roster.controller.js';
import type { InvitationController } from '../controllers/invitation.controller.js';

export function createHostStationsRouter(
  controller: StationController,
  analyticsController: AnalyticsController,
  rosterController: RosterController,
  invitationController: InvitationController
): Router {
  const router = Router();
  router.use(requireHost);
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.delete('/:stationId', controller.deleteStation);
  router.patch('/:stationId', controller.update);
  router.post('/:stationId/categories', controller.createCategory);
  router.patch('/:stationId/categories/:categoryId', controller.renameCategory);
  router.put('/:stationId/categories/order', controller.reorderCategories);
  router.delete('/:stationId/categories/:categoryId', controller.deleteCategory);
  router.post('/:stationId/categories/:categoryId/candidates', controller.createCandidate);
  router.patch('/:stationId/candidates/:candidateId', controller.editCandidate);
  router.delete('/:stationId/candidates/:candidateId', controller.deleteCandidate);
  router.post('/:stationId/uploads/sign', controller.signUpload);
  router.put('/:stationId/logo', controller.updateLogo);
  router.put('/:stationId/voting-config', controller.votingConfig);
  router.post('/:stationId/launch', controller.launch);
  router.post('/:stationId/start-voting', controller.startVoting);
  router.post('/:stationId/cancel', controller.cancel);
  const roster = Router({ mergeParams: true });
  roster.get('/', rosterController.list);
  roster.post('/import', rosterController.import);
  roster.post('/members', rosterController.add);
  roster.patch('/members/:memberId', rosterController.update);
  roster.delete('/members/:memberId', rosterController.delete);
  roster.get('/export.csv', rosterController.exportCsv);
  router.use('/:stationId/roster', roster);
  router.post('/:stationId/invitations/dispatch', invitationController.dispatch);
  router.get('/:stationId/invitations/status', invitationController.status);
  router.post(
    '/:stationId/roster/members/:memberId/resend',
    invitationController.resend
  );
  const analytics = Router({ mergeParams: true });
  analytics.get('/snapshot', analyticsController.snapshot);
  analytics.get('/audit', analyticsController.audit);
  analytics.get('/export.csv', analyticsController.exportCsv);
  router.use('/:stationId/analytics', analytics);
  router.get('/:stationId/activity-log', controller.activity);
  router.get('/:stationId', controller.detail);
  return router;
}

export function createPublicStationsRouter(
  controller: StationController,
  votingController: VotingController
): Router {
  const router = Router({ mergeParams: true });
  router.post('/:publicId/vote/enter', votingController.enter);
  router.post('/:publicId/vote/submit', votingController.submit);
  router.get('/:publicId/results', votingController.results);
  router.get('/:publicId', controller.publicDetail);
  return router;
}
