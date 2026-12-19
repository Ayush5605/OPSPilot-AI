import { useEffect, useState } from "react";
import { alertApi } from "../../services/alert.api";
import { useWorkspace } from "../../hooks/useWorkspace";
import { useToast } from "../../hooks/useToast";
import { Button, Field, Modal, Select } from "../common";
import { SCENARIOS } from "../../utils/constants";

export default function SimulateAlertModal({ open, onClose, services = [], onDone }) {
  const { currentId } = useWorkspace();
  const toast = useToast();
  const [scenario, setScenario] = useState(SCENARIOS[0].value);
  const [serviceId, setServiceId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && !serviceId && services[0]) setServiceId(services[0]._id);
  }, [open, services, serviceId]);

  const send = async () => {
    setBusy(true);
    try {
      const res = await alertApi.simulate(currentId, { scenario, serviceId: serviceId || undefined });
      toast.success(
        res.isNewIncident ? "Alert sent, new incident created" : "Alert sent, added to the open incident",
        `${res.incident.alertCount} alert${res.incident.alertCount === 1 ? "" : "s"} on this incident`
      );
      onDone?.(res);
      onClose();
    } catch (e) {
      toast.error("Could not send the alert", e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Simulate an alert"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={send} loading={busy} disabled={services.length === 0}>Send alert</Button>
        </>
      }
    >
      {services.length === 0 ? (
        <p className="text-sm text-slate-600">Add a service first. Alerts are always attached to a service.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Sends a test alert through the same pipeline as a real webhook. Sending the same scenario twice shows deduplication: the second alert joins the first incident.</p>
          <Field label="Scenario" htmlFor="sim-scenario">
            <Select id="sim-scenario" value={scenario} onChange={(e) => setScenario(e.target.value)}>
              {SCENARIOS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
          <Field label="Service" htmlFor="sim-service">
            <Select id="sim-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              {services.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.environment.toLowerCase()})</option>)}
            </Select>
          </Field>
        </div>
      )}
    </Modal>
  );
}
