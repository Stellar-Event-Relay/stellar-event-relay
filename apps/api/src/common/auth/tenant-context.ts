import type { TenantSummary } from '@stellar-relay/shared';
import type { Request } from 'express';

export type TenantContext = TenantSummary;

export type TenantRequest = Request & { tenant?: TenantContext };
