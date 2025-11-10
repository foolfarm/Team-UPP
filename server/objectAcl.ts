// Referenced from blueprint:javascript_object_storage integration
import { File } from "@google-cloud/storage";

const ACL_POLICY_METADATA_KEY = "custom:aclPolicy";

// The type of the access group.
export enum ObjectAccessGroupType {
  PROJECT_MEMBER = "PROJECT_MEMBER", // Members of a project (owner, assignees, admins)
  TASK_ASSIGNEE = "TASK_ASSIGNEE", // Assignees of a specific task
}

// The logic user group that can access the object.
export interface ObjectAccessGroup {
  type: ObjectAccessGroupType;
  id: string;
}

export enum ObjectPermission {
  READ = "read",
  WRITE = "write",
}

export interface ObjectAclRule {
  group: ObjectAccessGroup;
  permission: ObjectPermission;
}

// The ACL policy of the object.
export interface ObjectAclPolicy {
  owner: string;
  visibility: "public" | "private";
  aclRules?: Array<ObjectAclRule>;
}

// Check if the requested permission is allowed based on the granted permission.
function isPermissionAllowed(
  requested: ObjectPermission,
  granted: ObjectPermission,
): boolean {
  // Users granted with read or write permissions can read the object.
  if (requested === ObjectPermission.READ) {
    return [ObjectPermission.READ, ObjectPermission.WRITE].includes(granted);
  }

  // Only users granted with write permissions can write the object.
  return granted === ObjectPermission.WRITE;
}

// The base class for all access groups.
abstract class BaseObjectAccessGroup implements ObjectAccessGroup {
  constructor(
    public readonly type: ObjectAccessGroupType,
    public readonly id: string,
  ) {}

  // Check if the user is a member of the group.
  public abstract hasMember(userId: string): Promise<boolean>;
}

// Project member access group - members can access task PDFs
class ProjectMemberAccessGroup extends BaseObjectAccessGroup {
  constructor(public readonly id: string) {
    super(ObjectAccessGroupType.PROJECT_MEMBER, id);
  }

  async hasMember(userId: string): Promise<boolean> {
    if (!userId) return false;
    
    // Import db here to avoid circular dependencies
    const { db } = await import("./db");
    const { eq, and } = await import("drizzle-orm");
    const { projects, projectMembers, users } = await import("@shared/schema");
    
    // Check if user is admin
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    
    if (user?.isAdmin) return true;
    
    // Check if user is project creator
    const project = await db.query.projects.findFirst({
      where: eq(projects.id, this.id),
    });
    
    if (project?.createdById === userId) return true;
    
    // Check if user is a project member (BOTH projectId and userId must match)
    const member = await db.query.projectMembers.findFirst({
      where: and(
        eq(projectMembers.projectId, this.id),
        eq(projectMembers.userId, userId)
      ),
    });
    
    return !!member;
  }
}

// Task assignee access group - assignees can access task PDFs
class TaskAssigneeAccessGroup extends BaseObjectAccessGroup {
  constructor(public readonly id: string) {
    super(ObjectAccessGroupType.TASK_ASSIGNEE, id);
  }

  async hasMember(userId: string): Promise<boolean> {
    if (!userId) return false;
    
    const { db } = await import("./db");
    const { eq, and } = await import("drizzle-orm");
    const { tasks, taskAssignees, users } = await import("@shared/schema");
    
    // Check if user is admin
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });
    
    if (user?.isAdmin) return true;
    
    // Get the task
    const task = await db.query.tasks.findFirst({
      where: eq(tasks.id, this.id),
    });
    
    if (!task) return false;
    
    // Check if user is owner or approver
    if (task.ownerId === userId || task.approverId === userId) return true;
    
    // Check if user is an assignee (BOTH taskId and userId must match)
    const assignee = await db.query.taskAssignees.findFirst({
      where: and(
        eq(taskAssignees.taskId, this.id),
        eq(taskAssignees.userId, userId)
      ),
    });
    
    return !!assignee;
  }
}

function createObjectAccessGroup(
  group: ObjectAccessGroup,
): BaseObjectAccessGroup {
  switch (group.type) {
    case ObjectAccessGroupType.PROJECT_MEMBER:
      return new ProjectMemberAccessGroup(group.id);
    case ObjectAccessGroupType.TASK_ASSIGNEE:
      return new TaskAssigneeAccessGroup(group.id);
    default:
      throw new Error(`Unknown access group type: ${group.type}`);
  }
}

// Sets the ACL policy to the object metadata.
export async function setObjectAclPolicy(
  objectFile: File,
  aclPolicy: ObjectAclPolicy,
): Promise<void> {
  const [exists] = await objectFile.exists();
  if (!exists) {
    throw new Error(`Object not found: ${objectFile.name}`);
  }

  await objectFile.setMetadata({
    metadata: {
      [ACL_POLICY_METADATA_KEY]: JSON.stringify(aclPolicy),
    },
  });
}

// Gets the ACL policy from the object metadata.
export async function getObjectAclPolicy(
  objectFile: File,
): Promise<ObjectAclPolicy | null> {
  const [metadata] = await objectFile.getMetadata();
  const aclPolicy = metadata?.metadata?.[ACL_POLICY_METADATA_KEY];
  if (!aclPolicy) {
    return null;
  }
  return JSON.parse(aclPolicy as string);
}

// Checks if the user can access the object.
export async function canAccessObject({
  userId,
  objectFile,
  requestedPermission,
}: {
  userId?: string;
  objectFile: File;
  requestedPermission: ObjectPermission;
}): Promise<boolean> {
  // When this function is called, the acl policy is required.
  const aclPolicy = await getObjectAclPolicy(objectFile);
  if (!aclPolicy) {
    return false;
  }

  // Public objects are always accessible for read.
  if (
    aclPolicy.visibility === "public" &&
    requestedPermission === ObjectPermission.READ
  ) {
    return true;
  }

  // Access control requires the user id.
  if (!userId) {
    return false;
  }

  // The owner of the object can always access it.
  if (aclPolicy.owner === userId) {
    return true;
  }

  // Go through the ACL rules to check if the user has the required permission.
  for (const rule of aclPolicy.aclRules || []) {
    const accessGroup = createObjectAccessGroup(rule.group);
    if (
      (await accessGroup.hasMember(userId)) &&
      isPermissionAllowed(requestedPermission, rule.permission)
    ) {
      return true;
    }
  }

  return false;
}
