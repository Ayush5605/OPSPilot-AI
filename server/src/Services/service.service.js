import { Service } from "../Models/Service.model.js";
import { Incident } from "../Models/Incident.model.js";
import { Membership } from "../Models/Membership.model.js";
import { ApiError } from "../utils/ApiErrors.js";

// Every team member must belong to this workspace
const assertMembers = async (workspaceId, userIds = []) => {
  if (!userIds.length) return;
  const unique = [...new Set(userIds)];
  const count = await Membership.countDocuments({ workspaceId, userId: { $in: unique } });
  if (count !== unique.length) throw new ApiError(400, "All team members must belong to this workspace");
};

const handleDuplicate = (err) => {
  if (err.code === 11000) throw new ApiError(409, "A service with this name already exists in this environment");
  throw err;
};

export const createService = async (workspaceId, data) => {
  await assertMembers(workspaceId, data.teamMembers);
  try {
    return await Service.create({ ...data, workspaceId });
  } catch (err) {
    handleDuplicate(err);
  }
};

export const listServices = async (workspaceId, { environment, status } = {}) => {
  const filter = { workspaceId };
  if (environment) filter.environment = environment;
  if (status) filter.status = status;

  const [services, counts] = await Promise.all([
    Service.find(filter).sort({ name: 1 }).lean(),
    Incident.aggregate([
      { $match: { workspaceId, isActive: true } },
      { $group: { _id: "$serviceId", n: { $sum: 1 } } },
    ]),
  ]);

  const byService = new Map(counts.map((c) => [c._id.toString(), c.n]));
  return services.map((s) => ({ ...s, activeIncidents: byService.get(s._id.toString()) || 0 }));
};

export const getService = async (workspaceId, serviceId) => {
  const service = await Service.findOne({ _id: serviceId, workspaceId });
  if (!service) throw new ApiError(404, "Service not found");
  return service;
};

export const updateService = async (workspaceId, serviceId, updates) => {
  if (updates.teamMembers) await assertMembers(workspaceId, updates.teamMembers);
  try {
    const service = await Service.findOneAndUpdate({ _id: serviceId, workspaceId }, updates, {
      new: true,
      runValidators: true,
    });
    if (!service) throw new ApiError(404, "Service not found");
    return service;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    handleDuplicate(err);
  }
};

export const deleteService = async (workspaceId, serviceId) => {
  const service = await Service.findOne({ _id: serviceId, workspaceId });
  if (!service) throw new ApiError(404, "Service not found");

  const active = await Incident.exists({ workspaceId, serviceId, isActive: true });
  if (active) throw new ApiError(409, "Resolve this service's active incidents before deleting it");

  await service.deleteOne();
};