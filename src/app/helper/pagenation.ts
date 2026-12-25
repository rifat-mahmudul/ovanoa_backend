export interface IOptions {
  page?: number;
  limit?: number;
  skip?: number;
  sortBy?: string;
  sortOrder?: string;
}

interface IPaginationResult {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

const paginationHelper = (
  options: IOptions,
  allowedSortFields: string[] = ['createdAt', 'updatedAt'],
): IPaginationResult => {
  const rawPage = Number(options.page);
  const rawLimit = Number(options.limit);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), 100)
      : 10;
  const skip = (page - 1) * limit;

  const requestedSort = options.sortBy || 'createdAt';
  const sortBy = allowedSortFields.includes(requestedSort)
    ? requestedSort
    : 'createdAt';

  const sortOrder: 'asc' | 'desc' =
    options.sortOrder === 'asc' ? 'asc' : 'desc';

  return {
    page,
    limit,
    skip,
    sortBy,
    sortOrder,
  };
};

export default paginationHelper;
