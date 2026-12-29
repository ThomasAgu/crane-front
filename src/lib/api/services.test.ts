import { expect, test } from "vitest";
import type { AppDto, CreateAppDto } from "@/lib/dto/AppDto";
import type { GroupCreateDto, UserGroupDto } from "@/lib/dto/GroupDto";
import type { CreateRepositoryDto } from "@/lib/dto/RepositoryDto";
import type { ScenarioExecutionRequestDto } from "@/lib/dto/ScenarioDto";
import type { TaskCreateDto, TaskGroupCreateDto } from "@/lib/dto/TaskDto";
import { logIn, stubApi } from "@/test/utils";
import { ActionService } from "./actionService";
import { AlertService } from "./alertService";
import { AppService } from "./appService";
import { AuthService } from "./authService";
import { DockerHubService } from "./dockerHubService";
import { GroupService } from "./groupService";
import { MonitoringService } from "./monitoringService";
import { NotificationService } from "./notificationService";
import { PermissionService } from "./permissionService";
import { ReportService } from "./reportService";
import { RepositoryService } from "./repositoryService";
import { RoleService } from "./roleService";
import { RuleService } from "./ruleService";
import { ScenarioService } from "./scenarioService";
import { TaskService } from "./taskService";
import { UserService } from "./userService";

const data = { name: "x" };
const app = data as unknown as CreateAppDto;
const repository = data as unknown as CreateRepositoryDto;
const scenario = data as unknown as ScenarioExecutionRequestDto;
const assignment = { task_id: 1 } as unknown as TaskGroupCreateDto;
const membership = { user_id: 2, group_id: 1, role_id: 4 } as UserGroupDto;
const role = { name: "x", built_in: false };

test.each<[string, () => Promise<unknown>, unknown?]>([
  ["GET /action", () => ActionService.get_all()],
  ["GET /alert/1", () => AlertService.getAlertsForApp("1")],
  ["POST /alert/1", () => AlertService.create("1", data), data],
  ["PATCH /alert/1/alert/2", () => AlertService.update("1", 2, { data }), data],
  ["DELETE /alert/1/alert/2", () => AlertService.deleteAlert("1", 2)],
  ["GET /apps", () => AppService.getAll()],
  ["GET /apps/1", () => AppService.get("1")],
  ["POST /apps", () => AppService.create(app), data],
  ["PATCH /apps/1", () => AppService.update({ id: 1, name: "x" } as Pick<AppDto, "id">), { id: 1, name: "x" }],
  ["DELETE /apps/1", () => AppService.delete("1")],
  ["POST /apps/1/start", () => AppService.start("1")],
  ["POST /apps/1/stop", () => AppService.stop("1")],
  ["POST /apps/1/restart", () => AppService.restart("1")],
  ["POST /apps/1/scale", () => AppService.scale("1")],
  ["POST /apps/1/logs", () => AppService.getLogs("1")],
  ["POST /apps/1/stats", () => AppService.getStats("1")],
  ["POST /apps/refresh", () => AppService.refresh()],
  ["POST /auth/google", () => AuthService.googleLogin({ access_token: "t" }), { access_token: "t" }],
  ["GET /docker-hub/search?query=node", () => DockerHubService.searchDockerImages("node")],
  ["GET /docker-hub/library/a%20b/details", () => DockerHubService.getImageDetails("library/a b")],
  ["GET /groups", () => GroupService.getGroupsForUser()],
  ["GET /groups/1", () => GroupService.getGroup("1")],
  ["POST /groups", () => GroupService.createGroup(data as GroupCreateDto), data],
  ["POST /groups/add_user/", () => GroupService.addUserFromGroup(membership), membership],
  ["POST /groups/remove_user/", () => GroupService.removeUserFromGroup(membership), membership],
  ["DELETE /groups/1", () => GroupService.deleteGroup("1")],
  ["POST /monitoring", () => MonitoringService.startMonitoring()],
  ["POST /monitoring/stop", () => MonitoringService.stopMonitoring()],
  ["POST /monitoring/restart", () => MonitoringService.restartMonitoring()],
  ["POST /monitoring/alert", () => MonitoringService.getMonitoring()],
  ["GET /notifications", () => NotificationService.getNotifications()],
  ["POST /notifications/1/read", () => NotificationService.readNotification("1")],
  ["POST /notifications/read-all", () => NotificationService.readAllNotifications()],
  ["DELETE /notifications/1", () => NotificationService.deleteNotification("1")],
  ["GET /permissions", () => PermissionService.getAll()],
  ["POST /permissions", () => PermissionService.save()],
  ["GET /reports/1/stats?time_range=1h", () => ReportService.getStats("1")],
  ["POST /apps/1/stats", () => ReportService.getStats("1", "0")],
  ["GET /reports/1/alerts?time_range=1d", () => ReportService.getAlerts("1", "1d")],
  ["GET /reports/1/alerts/active", () => ReportService.getActiveAlerts("1")],
  ["GET /reports/1/combined?time_range=1h", () => ReportService.getCombined("1")],
  ["GET /repository", () => RepositoryService.getRepositories()],
  ["GET /repository/1", () => RepositoryService.getRepository("1")],
  ["POST /repository", () => RepositoryService.createRepository(repository), data],
  ["PATCH /repository", () => RepositoryService.updateRepository(repository), data],
  ["POST /repository/1/vote_up", () => RepositoryService.voteUpRepository("1")],
  ["POST /repository/1/vote_down", () => RepositoryService.voteDownRepository("1")],
  ["POST /repository/1/favourite", () => RepositoryService.favouriteRepository("1")],
  ["POST /repository/1/download", () => RepositoryService.downloadRepository("1")],
  ["POST /repository/1/approve", () => RepositoryService.approveRepository("1")],
  ["POST /repository/1/reject", () => RepositoryService.rejectRepository("1", "no"), { message: "no" }],
  ["DELETE /repository/1", () => RepositoryService.deleteRepository("1")],
  ["GET /roles", () => RoleService.getAll()],
  ["GET /roles/1", () => RoleService.get("1")],
  ["GET /roles/user/2", () => RoleService.getUserRoles(2)],
  ["GET /roles/1/permissions", () => RoleService.getPermissionsRoles(1)],
  ["POST /roles", () => RoleService.create("x"), data],
  ["POST /roles/1/user/2", () => RoleService.appendToUser(2, 1), { userID: 2, roleID: 1 }],
  ["DELETE /roles/1/user/2", () => RoleService.removeToUser(2, 1), { userID: 2, roleID: 1 }],
  ["POST /roles/1/permissions/3", () => RoleService.appendPermissionToRole(1, 3), { roleID: 1, permissionID: 3 }],
  ["DELETE /roles/1/permissions/3", () => RoleService.removePermissionToRole(1, 3), { roleID: 1, permissionID: 3 }],
  ["PATCH /roles/1", () => RoleService.update(1, role), role],
  ["DELETE /roles/1", () => RoleService.delete(1)],
  ["POST /rules", () => RuleService.start()],
  ["POST /rules/stop", () => RuleService.stop()],
  ["POST /rules/restart", () => RuleService.restart()],
  ["GET /scenario/", () => ScenarioService.getAll()],
  ["POST /scenario/app/1/execute", () => ScenarioService.execute(1, scenario), data],
  ["GET /tasks", () => TaskService.getTasks()],
  ["POST /tasks", () => TaskService.createTask(data as TaskCreateDto), data],
  ["POST /tasks/assign", () => TaskService.assignTaskToGroup(assignment), assignment],
  ["POST /tasks/remove/1", () => TaskService.removeTaskFromGroup(1)],
  ["DELETE /tasks/1", () => TaskService.deleteTask("1")],
  ["GET /users", () => UserService.getAll()],
  ["GET /users/1", () => UserService.get("1")],
  ["POST /users/enable/1", () => UserService.enable(1)],
  ["POST /users/disable/1", () => UserService.disable(1)],
])("%s", async (request, send, body) => {
  logIn();
  const calls = stubApi({ [request]: { ok: true } });
  await expect(send()).resolves.toEqual({ ok: true });
  expect(calls).toHaveLength(1);
  expect(calls[0].body).toEqual(body);
});
