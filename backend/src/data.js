const demoImages = [
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600607687644-c7171b42498b?auto=format&fit=crop&w=1200&q=80',];
export const db = {
  auctions: [
    {
      id: 'auction-1',
      status: 'active',
      apartment: {
        id: 'apt-1',
        title: 'Квартира №1',
        complexName: 'ЖК Prime Park',
        address: 'Москва, примерный адрес',
        rooms: 3,
        area: 86.5,
        floor: 12,
        totalFloors: 24,
        finishType: 'White box',
        description:
          'Просторная квартира в современном жилом комплексе. Подходит для проживания, инвестиций или покупки по сниженной цене в формате аукциона.',
        images: demoImages},
      startPrice: 120_000_000,
      minPrice: 110_000_000,
      priceStep: 150_000,
      decreaseIntervalSeconds: 300,
      startedAt: Date.now() - 13 * 60 * 1000,
      manualCurrentPrice: null,
      updatedAt: Date.now()},
    {
      id: 'auction-2',
      status: 'active',
      apartment: {
        id: 'apt-2',
        title: 'Квартира №2',
        complexName: 'ЖК Prime Park',
        address: 'Москва, примерный адрес',
        rooms: 2,
        area: 64.2,
        floor: 7,
        totalFloors: 24,
        finishType: 'White box',
        description:
          'Двухкомнатная квартира с удобной планировкой, светлой кухней-гостиной и хорошим видом. Добавлена как пример второго лота.',
        images: [
          'https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80']},
      startPrice: 92_000_000,
      minPrice: 84_000_000,
      priceStep: 100_000,
      decreaseIntervalSeconds: 300,
      startedAt: Date.now() - 8 * 60 * 1000,
      manualCurrentPrice: null,
      updatedAt: Date.now()},
    {
      id: 'auction-3',
      status: 'active',
      apartment: {
        id: 'apt-3',
        title: 'Квартира №3',
        complexName: 'ЖК Prime Park',
        address: 'Москва, примерный адрес',
        rooms: 1,
        area: 42.8,
        floor: 18,
        totalFloors: 24,
        finishType: 'Предчистовая',
        description:
          'Компактная квартира для старта или инвестиций. Лот добавлен для проверки списка квартир и будущего редактирования через админ-бот.',
        images: [
          'https://images.unsplash.com/photo-1600210492493-0946911123ea?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80'],},
      startPrice: 58_000_000,
      minPrice: 52_000_000,
      priceStep: 75_000,
      decreaseIntervalSeconds: 300,
      startedAt: Date.now() - 3 * 60 * 1000,
      manualCurrentPrice: null,
      updatedAt: Date.now()}],
  get auction() {
    return this.auctions[0];
  },
  purchaseRequests: [],
  priceHistory: [
    {
      id: 'ph-1',
      auctionId: 'auction-1',
      price: 120_000_000,
      createdAt: new Date(Date.now() - 13 * 60 * 1000).toISOString(),
      reason: 'start'},
    {
      id: 'ph-2',
      auctionId: 'auction-2',
      price: 92_000_000,
      createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      reason: 'start'},
    {
      id: 'ph-3',
      auctionId: 'auction-3',
      price: 58_000_000,
      createdAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
      reason: 'start'}]};
