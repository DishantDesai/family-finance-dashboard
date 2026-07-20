import { APIGatewayProxyEventV2 } from "aws-lambda";
import { dbConnect } from "../utils/dbConnect";
import { success, error, parseBody } from "../utils/response";
import {
  PortfolioAccount,
  PortfolioAccountType,
  PortfolioOwner,
  RegisteredSubtype,
  GICDetails,
  GICStatus,
} from "../models/PortfolioAccount";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

interface CreateBody {
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: RegisteredSubtype;
  gic?: Omit<GICDetails, "status"> & { status?: GICStatus };
  isActive?: boolean;
}

type PortfolioAccountLean = {
  _id: unknown;
  type: PortfolioAccountType;
  owner: PortfolioOwner;
  name: string;
  institution?: string;
  accountSubtype?: RegisteredSubtype;
  gic?: GICDetails;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

function enrichGIC(account: PortfolioAccountLean) {
  if (account.type !== "gic" || !account.gic) return account;
  const { principal, interestRate, termMonths, maturityDate } = account.gic;
  const projectedValue =
    principal * Math.pow(1 + interestRate / 100, termMonths / 12);
  const daysUntilMaturity = Math.ceil(
    (new Date(maturityDate).getTime() - Date.now()) / MS_PER_DAY
  );
  return {
    ...account,
    projectedValue: Math.round(projectedValue * 100) / 100,
    daysUntilMaturity,
  };
}

export async function getAll(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const { type, owner } = event.queryStringParameters || {};
    const filter: Record<string, unknown> = { isActive: true };
    if (type) filter.type = type;
    if (owner) filter.owner = owner;
    const accounts = await PortfolioAccount.find(filter)
      .sort({ type: 1, owner: 1, name: 1 })
      .lean<PortfolioAccountLean[]>();
    return success(accounts.map(enrichGIC));
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to fetch portfolio accounts"
    );
  }
}

export async function create(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const body = parseBody<CreateBody>(event);

    if (!body.type || !body.owner || !body.name) {
      return error("type, owner, and name are required", 400);
    }

    if (body.type === "registered" && !body.accountSubtype) {
      return error(
        "accountSubtype (TFSA/RRSP/FHSA) is required for registered accounts",
        400
      );
    }

    if (body.type === "gic") {
      if (!body.gic) {
        return error("gic details are required for gic-type accounts", 400);
      }
      const g = body.gic;
      if (
        g.principal === undefined ||
        g.interestRate === undefined ||
        !g.termMonths ||
        !g.startDate ||
        !g.maturityDate
      ) {
        return error(
          "gic.principal, interestRate, termMonths, startDate, maturityDate are all required",
          400
        );
      }
    }

    if (body.type === "savings" && !body.institution) {
      return error("institution is required for savings accounts", 400);
    }

    const account = await PortfolioAccount.create(body);
    const obj = account.toObject() as PortfolioAccountLean;
    return success(enrichGIC(obj), 201);
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to create portfolio account"
    );
  }
}

export async function update(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Account id required", 400);
    const body = parseBody<Partial<CreateBody>>(event);
    const account = await PortfolioAccount.findByIdAndUpdate(id, body, {
      new: true,
    }).lean<PortfolioAccountLean>();
    if (!account) return error("Portfolio account not found", 404);
    return success(enrichGIC(account));
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to update portfolio account"
    );
  }
}

export async function remove(event: APIGatewayProxyEventV2) {
  try {
    await dbConnect();
    const id = event.pathParameters?.id;
    if (!id) return error("Account id required", 400);
    const account = await PortfolioAccount.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true }
    ).lean<PortfolioAccountLean>();
    if (!account) return error("Portfolio account not found", 404);
    return success({ deleted: true });
  } catch (err) {
    return error(
      err instanceof Error ? err.message : "Failed to delete portfolio account"
    );
  }
}
