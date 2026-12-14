import { Router } from 'express';
import { getPetById, listPets, listShelters } from '../services/adoptionService';
import { asyncHandler } from './helpers';

export const petRouter = Router();

petRouter.get(
  '/pets',
  asyncHandler(async (req, res) => {
    const { species, urgent, neutered, vaccinated, maxDistanceKm, district, q } = req.query as Record<
      string,
      string | undefined
    >;

    const pets = await listPets({
      species,
      urgent: urgent === 'true',
      neutered: neutered === 'true',
      vaccinated: vaccinated === 'true',
      maxDistanceKm: maxDistanceKm ? Number(maxDistanceKm) : undefined,
      district,
      q,
    });

    res.json({ pets });
  })
);

petRouter.get(
  '/pets/:id',
  asyncHandler(async (req, res) => {
    const pet = await getPetById(String(req.params.id));
    res.json({ pet });
  })
);

petRouter.get(
  '/shelters',
  asyncHandler(async (_req, res) => {
    const shelters = await listShelters();
    res.json({ shelters });
  })
);
