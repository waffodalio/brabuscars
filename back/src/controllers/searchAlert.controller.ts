import type { Request, Response } from "express";
import { createSearchAlertSchema, searchAlertIdParamSchema } from "../dto/searchAlert.dto";
import { searchAlertService } from "../services/searchAlert.service";
import { actorOf } from "../utils/actor";
import { success } from "../utils/apiResponse";

/** HTTP layer for `/api/alerts`: the calling user's own saved searches. */
export const searchAlertController = {
  async list(req: Request, res: Response): Promise<void> {
    res.status(200).json(success(await searchAlertService.list(actorOf(req).id)));
  },

  async create(req: Request, res: Response): Promise<void> {
    const dto = createSearchAlertSchema.parse(req.body);
    res.status(201).json(success(await searchAlertService.create(actorOf(req).id, dto)));
  },

  async remove(req: Request, res: Response): Promise<void> {
    const { id } = searchAlertIdParamSchema.parse(req.params);
    await searchAlertService.remove(actorOf(req).id, id);
    res.status(204).send();
  },
};
