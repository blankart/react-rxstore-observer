# React RxStore Observer

This is the official React bindings for [RxStore Observer](https://github.com/blankart/rxstore-observer).

This project is currently in development.

### Installation:
`react` (16.8 or newer) and `rxstore-observer` (1.1.1 or newer) are peer dependencies, so install them together with this package:
```bash
npm install react-rxstore-observer rxstore-observer react
```

### Usage:

A store to use in the examples below:
```js
// store.js
import { createRxStore } from 'rxstore-observer'

const reducer = ( state = { name: 'World' }, action ) => {
    switch ( action.type ) {
    case 'DO_SOMETHING_AWESOME': return { ...state, name: 'Awesome World' }
    default: return state
    }
}

export default createRxStore( reducer )
```

#### Hooks
```jsx
import * as React from 'react'
import { createStoreHooks } from 'react-rxstore-observer'
import store from './store'

const [ useStore, useDispatch ] = createStoreHooks( store )

const AwesomeComponent = () => {
    const name = useStore( state => state.name )
    const dispatch = useDispatch()
    return (
        <div>
            Hello { name } 
            <button onClick={ () => dispatch( { type: 'DO_SOMETHING_AWESOME' } ) }>Do something awesome!</button>
        </div>
    )
}

export default AwesomeComponent
```

A component re-renders only when what it selects changes. Plain objects and arrays are compared by their first level; everything else (including `Date`, `Map`, `Set` and class instances) is compared by reference.

#### Connector
```jsx
import * as React from 'react'
import { createConnector } from 'react-rxstore-observer'
import store from './store'

const withStore = createConnector( store )

const AwesomeComponent = ( { name, doSomething } ) => (
    <div>
        Hello { name }
        <button onClick={ doSomething }>Do something awesome!</button>
    </div>
)

const storeMapper = state => ( { name: state.name } )
const dispatchMapper = dispatch => ( { doSomething: () => dispatch( { type: 'DO_SOMETHING_AWESOME' } ) } )

export default withStore( storeMapper )( dispatchMapper )( AwesomeComponent )
```

#### Injecting a React context
`inject` lets dispatched actions perform side effects on an existing React context.
```jsx
import * as React from 'react'
import { inject } from 'react-rxstore-observer'
import store from './store'

export const TitleContext = React.createContext( { setTitle: title => { document.title = title } } )

const TitleObserver = inject( store, {
    context: TitleContext,
    // Leave `type` out to receive every action.
    type: 'DO_SOMETHING_AWESOME',
    subscribe: ( { setTitle }, action ) => {
        setTitle( action.type )
        // Optional: runs before the next call, when the context value changes, and on unmount.
        return () => setTitle( '' )
    },
} )

export default TitleObserver
```
Render it around the part of your app that needs it: `<TitleObserver><App/></TitleObserver>`.

### Upgrading to 2.0
- `react` and `rxstore-observer` are now peer dependencies. Add them to your own app if you relied on this package to install them. `react-dom`, `rxjs` and `typescript` are no longer installed by this package.
- `inject` without a `type` now receives every action (it used to receive none). With a `type`, only that exact type is received.
- A function returned from `subscribe` is now called, as documented.
- `inject` now subscribes before its children mount, so actions they dispatch while mounting are received.
- Selectors run during render, so they may depend on props. `Date`, `Map`, `Set` and class instances are now compared by reference.
