import { Router, type Request, type Response } from 'express';
import fileService from '../services/fileService.js';
import type { BoundaryPreset } from '../../shared/types.js';

const router = Router();
const PRESETS_DIR = fileService.getPath('boundary-presets');

router.get('/', async (req: Request, res: Response) => {
  try {
    const presets = await fileService.listJsonFiles<BoundaryPreset>(PRESETS_DIR, {
      sortBy: 'createdAt',
      order: 'desc'
    });
    res.json({ success: true, data: presets });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to load boundary presets' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const filePath = fileService.getPath('boundary-presets', `${req.params.id}.json`);
    const preset = await fileService.readJsonFile<BoundaryPreset>(filePath);

    if (!preset) {
      return res.status(404).json({ success: false, error: 'Boundary preset not found' });
    }

    res.json({ success: true, data: preset });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to load boundary preset' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const preset: BoundaryPreset = req.body;
    const filePath = fileService.getPath('boundary-presets', `${preset.id}.json`);

    if (await fileService.fileExists(filePath)) {
      return res.status(400).json({ success: false, error: 'Boundary preset ID already exists' });
    }

    await fileService.writeJsonFile(filePath, preset);
    res.json({ success: true, data: preset });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create boundary preset' });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const filePath = fileService.getPath('boundary-presets', `${req.params.id}.json`);
    const existing = await fileService.readJsonFile<BoundaryPreset>(filePath);

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Boundary preset not found' });
    }

    const updated = { ...existing, ...req.body };
    await fileService.writeJsonFile(filePath, updated);
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update boundary preset' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const filePath = fileService.getPath('boundary-presets', `${req.params.id}.json`);
    const deleted = await fileService.deleteFile(filePath);

    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Boundary preset not found' });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to delete boundary preset' });
  }
});

export default router;
