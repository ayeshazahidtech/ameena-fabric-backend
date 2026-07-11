import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async findTree() {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });

    const byId = new Map<string, any>();
    categories.forEach((c) => byId.set(c.id, { ...c, children: [] }));

    const roots: any[] = [];
    byId.forEach((cat) => {
      if (cat.parentId && byId.has(cat.parentId)) {
        byId.get(cat.parentId).children.push(cat);
      } else {
        roots.push(cat);
      }
    });

    return roots;
  }

  async findBySlug(slug: string) {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      include: { children: true, parent: true },
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.category.findUnique({
      where: { slug },
    });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException('Slug is already in use');
    }
  }

  async create(dto: CreateCategoryDto) {
    await this.assertSlugAvailable(dto.slug);
    return this.prisma.category.create({ data: dto });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');
    if (dto.slug) await this.assertSlugAvailable(dto.slug, id);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found');
    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }
}
