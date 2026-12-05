package fr.skindeep.paper.power;

public enum Form {
    /** Рой сворачивается из тела в куб. */
    ENTERING,
    /** Куб 0,9 блока — основная форма роя. */
    CUBE,
    CLIMB,
    BOAT,
    BLOCK,
    FLUID,
    MOB,
    /** Летит к точке переноса. */
    TRANSFER,
    /** Рой собирается обратно в тело. */
    LEAVING
}
