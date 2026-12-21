import type {
  AuthenticatedPrincipal,
  PaginationMeta,
  UserAddressDto,
  UserProfileDto,
} from '@cleanhome/contracts';
import type { UserRepository } from './repository.js';
import type {
  CreateAddressInput,
  ListUsersQuery,
  UpdateAddressInput,
  UpdateProfileInput,
} from './validation.js';

export class UserService {
  private readonly repository: UserRepository;

  constructor(repository: UserRepository) {
    this.repository = repository;
  }

  public async getMyProfile(principal: AuthenticatedPrincipal): Promise<UserProfileDto> {
    return this.repository.getMyProfile(principal);
  }

  public async updateMyProfile(
    principal: AuthenticatedPrincipal,
    patch: UpdateProfileInput,
  ): Promise<UserProfileDto> {
    return this.repository.updateMyProfile(principal, patch);
  }

  public async listUsers(
    query: ListUsersQuery,
  ): Promise<{ items: UserProfileDto[]; meta: PaginationMeta }> {
    return this.repository.listUsers(query);
  }

  public async getUserProfileById(targetUserId: number): Promise<UserProfileDto> {
    return this.repository.getProfileById(targetUserId);
  }

  public async listMyAddresses(principal: AuthenticatedPrincipal): Promise<UserAddressDto[]> {
    return this.repository.listMyAddresses(principal);
  }

  public async createMyAddress(
    principal: AuthenticatedPrincipal,
    input: CreateAddressInput,
  ): Promise<UserAddressDto> {
    return this.repository.createMyAddress(principal, input);
  }

  public async updateMyAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
    patch: UpdateAddressInput,
  ): Promise<UserAddressDto> {
    return this.repository.updateMyAddress(principal, addressId, patch);
  }

  public async deleteMyAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
  ): Promise<{ deleted: boolean; id: number }> {
    return this.repository.deleteMyAddress(principal, addressId);
  }

  public async setMyDefaultAddress(
    principal: AuthenticatedPrincipal,
    addressId: number,
  ): Promise<UserAddressDto> {
    return this.repository.setMyDefaultAddress(principal, addressId);
  }
}
