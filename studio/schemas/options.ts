/** These need at least MIN_SIZES. Bags, accessories and categories you add may also come in one size. */
export const CLOTHING_CATEGORIES = ['T-Shirts', 'Hoodies', 'Jackets', 'Jeans', 'Pants', 'Co-ords'];
export const MIN_SIZES = 2;
export const ONE_SIZE = 'One size';

/** The sizes offered as tick boxes. Add a new size here. */
export const productSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', '38', ONE_SIZE];

export const newKey = () => crypto.randomUUID().slice(0, 12);
