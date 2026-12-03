import { AuthSession } from '../auth/auth-session.js';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from './thingsboard-factory-api.js';
import {
  availabilityMetadataMatches,
  availabilityPrerequisite,
  type AvailabilityChainSpec,
} from '../../factory/model/availability-provisioning.js';
interface Chain {
  id: { id: string };
  name: string;
  root: boolean;
  additionalInfo?: Record<string, unknown>;
}
export interface AvailabilitySetupStatus {
  chainId: string | null;
  configured: boolean;
  canEnable: boolean;
  canConfigure?: boolean;
  message: string;
}
@Injectable({ providedIn: 'root' })
export class AvailabilityProvisioning {
  private readonly access = inject(AuthSession);
  private readonly http = inject(HttpClient);
  private readonly api = inject(ThingsBoardFactoryApi);
  private get<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(url).pipe(timeout(20000)));
  }
  private post<T>(url: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(url, body).pipe(timeout(30000)));
  }
  private async spec(
    machineId: string,
    daily: boolean | 'shift' | 'current-shift' = false,
  ): Promise<AvailabilityChainSpec> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(machineId))
      throw new Error('Save the machine first.');
    const spec = await this.get<AvailabilityChainSpec>(
      daily === 'current-shift'
        ? '/availability-current-shift-v1.json'
        : daily === 'shift'
          ? '/availability-shift-v1.json'
          : daily
            ? '/availability-daily-v1.json'
            : '/availability-rule-chain-v2.json',
    );
    spec.ruleChain.name = `Factory ${daily === 'current-shift' ? 'current shift availability v1' : daily === 'shift' ? 'shift availability v1' : daily ? 'daily availability v1' : 'availability v2'} · ${machineId}`;
    spec.metadata.nodes[0]!.configuration['originatorId'] = machineId;
    return spec;
  }
  private async chains(name: string): Promise<Chain[]> {
    const matches: Chain[] = [];
    for (let page = 0; ; page++) {
      const result = await this.get<{ data: Chain[]; hasNext: boolean }>(
        `/api/ruleChains?pageSize=100&page=${page}&type=CORE`,
      );
      matches.push(...result.data.filter((c) => c.name === name));
      if (!result.hasNext) return matches;
    }
  }
  async inspect(
    machineId: string,
    daily: boolean | 'shift' | 'current-shift' = false,
  ): Promise<AvailabilitySetupStatus> {
    const [spec, machine] = await Promise.all([
      this.spec(machineId, daily),
      firstValueFrom(this.api.loadMachine(machineId)),
    ]);
    const prerequisite = availabilityPrerequisite(machine.model);
    const admin = this.access.canProvisionAvailability();
    const found = await this.chains(spec.ruleChain.name);
    if (found.length > 1)
      return {
        canConfigure: admin,
        chainId: null,
        configured: false,
        canEnable: false,
        message: 'Duplicate calculations found. Review them in ThingsBoard.',
      };
    const chain = found[0];
    if (chain) {
      const meta = await this.get<AvailabilityChainSpec['metadata']>(
        `/api/ruleChain/${chain.id.id}/metadata`,
      );
      if (!chain.root && availabilityMetadataMatches(meta, spec.metadata))
        return {
          canConfigure: admin,
          chainId: chain.id.id,
          configured: true,
          canEnable: false,
          message: prerequisite || 'Configured · runs every minute',
        };
      // Recover only an empty shell with this generated description, never an edited chain.
      const empty =
        !chain.root &&
        chain.additionalInfo?.['description'] === spec.ruleChain.additionalInfo['description'] &&
        !meta.nodes?.length &&
        !meta.connections?.length &&
        !meta.ruleChainConnections?.length;
      return {
        canConfigure: admin,
        chainId: chain.id.id,
        configured: false,
        canEnable: empty && admin && !prerequisite,
        message: empty
          ? 'Setup incomplete. Retry to finish.'
          : 'The calculation was changed. Review it in ThingsBoard.',
      };
    }
    return {
      canConfigure: admin,
      chainId: null,
      configured: false,
      canEnable: admin && !prerequisite,
      message:
        prerequisite ||
        (admin ? 'Not configured' : 'A tenant administrator must enable availability.'),
    };
  }
  async enable(
    machineId: string,
    daily: boolean | 'shift' | 'current-shift' = false,
  ): Promise<AvailabilitySetupStatus> {
    if (!this.access.canProvisionAvailability())
      throw new Error('A tenant administrator must enable availability.');
    const status = await this.inspect(machineId, daily);
    if (status.configured) return status;
    if (!status.canEnable) throw new Error(status.message);
    const spec = await this.spec(machineId, daily);
    const chain = status.chainId
      ? { id: { id: status.chainId } }
      : await this.post<Chain>('/api/ruleChain', spec.ruleChain);
    try {
      await this.post('/api/ruleChain/metadata', { ...spec.metadata, ruleChainId: chain.id });
      const verified = await this.inspect(machineId, daily);
      if (!verified.configured) throw new Error(verified.message);
      return verified;
    } catch {
      throw new Error(
        'Availability setup could not be confirmed. Refresh its status before retrying.',
      );
    }
  }
}
