import { createPrismaRepository } from "@/lib/prismaRepository";
import type { Repository } from "@/lib/repository";
import type { Voucher } from "./types";

export const voucherRepository: Repository<Voucher> = createPrismaRepository<Voucher>("voucher");
