/**
 * Plain objects are object literals or `Object.create( null )`. Dates, Maps,
 * Sets and class instances keep their data outside of their own keys, so
 * they can only be compared by reference.
 * 
 * @internal
 */
const isPlainObject = ( value: unknown ): boolean => {
    const prototype = Object.getPrototypeOf( value )
    return prototype === null || Object.getPrototypeOf( prototype ) === null
}

/** @internal */
const shallowEqual = ( object1: unknown, object2: unknown ): boolean => {
    if ( Object.is( object1, object2 ) ) {
        return true
    }

    if ( 
        typeof object1 !== 'object' ||
        typeof object2 !== 'object' ||
        object1 === null ||
        object2 === null 
    ) {
        return false
    }

    if ( Array.isArray( object1 ) || Array.isArray( object2 ) ) {
        if ( ! Array.isArray( object1 ) || ! Array.isArray( object2 ) || object1.length !== object2.length ) {
            return false
        }
    } else if ( ! isPlainObject( object1 ) || ! isPlainObject( object2 ) ) {
        return false
    }

    const record1 = object1 as Record<string, unknown>
    const record2 = object2 as Record<string, unknown>
    const keys1 = Object.keys( record1 )

    if ( keys1.length !== Object.keys( record2 ).length ) {
        return false
    }

    return keys1.every( key => 
        Object.prototype.hasOwnProperty.call( record2, key ) && Object.is( record1[ key ], record2[ key ] )
    )
}

export default shallowEqual
